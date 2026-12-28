// A creature's conditions: an applied list [{ id, value?, detail? }] in table state, in the order they were applied.
import { BY_CONDITION as BY_ID } from './data.js'
import { stack, total } from '../numbers/stack.js'

export { CONDITIONS, BY_CONDITION } from './data.js'
export { hpOffer } from './offer.js'

/** "Frightened 2", "Persistent damage (2d6 fire)". */
export function conditionLabel({ id, value, detail }) {
  const d = BY_ID[id]
  if (d.detail) return `${d.name}${detail ? ` (${detail})` : ''}`
  return d.valued ? `${d.name} ${value}` : d.name
}

/** Persistent damage is one condition per damage type: the last word of "2d6 fire". */
const keyOf = ({ id, detail }) => (BY_ID[id].detail ? `${id}:${(detail || '').split(' ').pop()}` : id)

/** Whether a persistent damage amount is dice ("2d6", "1d6+2") or a plain number ("4"), as the rules read "X persistent [type] damage". */
const AMOUNT = /^[1-9]\d*(?:d[1-9]\d*(?:[+-]\d+)?)?$/i
export const isDamageAmount = (s) => AMOUNT.test(String(s ?? '').trim())

/**
 * The list with a condition added or changed; a valued one at 0 is removed. A changed one keeps its place.
 */
export function setCondition(applied, id, value, detail) {
  const d = BY_ID[id]
  const next = { id, ...(d.valued ? { value: Math.min(d.max, Math.max(1, value || 1)) } : {}), ...(d.detail ? { detail } : {}) }
  // What brought the condition along (a worn item, Bulk) still does: the mark stays on it as its value changes.
  const prev = applied.find((c) => keyOf(c) === keyOf(next))
  if (prev?.auto) next.auto = prev.auto
  if (d.valued && value === 0) return applied.filter((c) => keyOf(c) !== keyOf(next))
  const list = d.replaces ? applied.filter((c) => c.id === id || !d.replaces.includes(c.id)) : applied
  return list.some((c) => keyOf(c) === keyOf(next)) ? list.map((c) => (keyOf(c) === keyOf(next) ? next : c)) : [...list, next]
}
/** Whether a creature with these immunities can't have the condition. A persistent damage one is "persistent:<type>". */
export const immuneTo = (immune, c) => !!immune && (immune.includes(c.id) || (!!BY_ID[c.id]?.detail && immune.includes(keyOf(c))))

export const removeCondition = (applied, c) => applied.filter((x) => !(x.id === c.id && (c.detail === undefined || x.detail === c.detail)))

/**
 * What is in effect: brought-along conditions added (`from`, the name of what brought one; `root`, the applied id it comes from),
 * duplicates merged (the highest value; one applied itself wins over one brought along), overridden ones marked `suppressedBy`.
 */
export function resolveConditions(applied) {
  const out = []
  // Of one condition the highest value counts, however it was come by; one applied itself is named for itself.
  const put = (c) => {
    const prev = out.find((x) => x.key === c.key)
    if (!prev) return out.push(c)
    const value = Math.max(c.value ?? 0, prev.value ?? 0)
    if (!c.from && prev.from) Object.assign(prev, c)
    if (value) prev.value = value
  }
  const walk = (c, from, root) => {
    put({ ...c, key: keyOf(c), from, root })
    for (const implied of BY_ID[c.id].implies || []) {
      const [id, value] = implied.split(':')
      walk({ id, ...(BY_ID[id].valued ? { value: Number(value || 1) } : {}) }, from || BY_ID[c.id].name, root)
    }
    // What the character's own features make a condition bring along (an oracle's curse).
    for (const brought of c.brings || []) walk(brought, from || BY_ID[c.id].name, root)
  }
  // A list stored by an older version may name a condition that isn't one.
  for (const c of applied) if (BY_ID[c.id]) walk(c, null, c.id)
  for (const c of out) {
    const by = out.find((o) => BY_ID[o.id].overrides?.includes(c.id) && !(BY_ID[c.id].replaces && BY_ID[o.id].replaces))
    c.suppressedBy = by ? BY_ID[by.id].name : null
  }
  return out
}

/** The lines the applied conditions put on a number known by these selectors: { lines, situational }. Stacking is not done here. */
export function conditionLines(applied, selectors, level) {
  const has = (...names) => names.some((n) => selectors.includes(n))
  const lines = []
  const situational = []
  for (const c of resolveConditions(applied)) {
    const d = BY_ID[c.id]
    if (!d.fx || c.suppressedBy) continue
    for (const { situational: when, ...l } of d.fx(has, c.value ?? 0, level)) {
      // `slug`: what an AdjustModifier names a condition's penalty by.
      const tag = { cond: c.id, slug: c.id, roots: [c.root, c.id] }
      const label = l.label || conditionLabel(c) + (c.from ? ` (from ${c.from})` : '')
      if (when) situational.push({ ...l, label: `${conditionLabel(c)}: ${when}`, text: true, ...tag })
      else lines.push({ label, value: l.value, type: l.type, ...tag })
    }
  }
  return { lines, situational }
}

/** A number's lines with the conditions on it, stacked: { lines, situational, delta }, `delta` being what they change. */
export function conditioned(base, selectors, applied, level) {
  const cond = conditionLines(applied, selectors, level)
  const lines = stack(base, cond.lines)
  return { lines, situational: cond.situational, delta: total(lines) - total(stack(base, [])) }
}

/** The HP drained takes off the maximum. */
export const drainedLoss = (applied, level) => -total(conditionLines(applied, ['hp'], level).lines)

/**
 * What a rest does to conditions (Player Core, "Rest and Daily Preparations" and each condition): a night (8 h, and 24 h counts as one)
 * lowers drained and doomed by 1 and ends fatigued; a week ends all three; wounded ends at full HP after 10 minutes' rest (every rest
 * here). Nothing else changes. Returns { list, changes, kept }, the last two in words.
 */
export function restConditions(applied, kind, { fullHp }) {
  const night = kind === '8h' || kind === '24h'
  const week = kind === 'extended'
  const changes = []
  const touched = new Set()
  const list = applied.flatMap((c) => {
    const lowered = (night || week) && (c.id === 'drained' || c.id === 'doomed')
    // Refocus lowers Cursebound by 1, and nothing else removes it (Player Core 2, "Oracular Curse").
    const refocused = kind === 'refocus' && c.id === 'cursebound'
    const ends = (refocused && c.value <= 1) || ((night || week) && c.id === 'fatigued') || (fullHp && c.id === 'wounded') || (lowered && (week || c.value <= 1))
    if (!ends && !lowered && !refocused) return [c]
    touched.add(c)
    changes.push(ends ? `${conditionLabel(c)} ended${c.id === 'wounded' ? ' (full HP and rested)' : ''}` : `${BY_ID[c.id].name} ${c.value} → ${c.value - 1}`)
    return ends ? [] : [{ ...c, value: c.value - 1 }]
  })
  return { list, changes, kept: applied.filter((c) => !touched.has(c)).map(conditionLabel) }
}
