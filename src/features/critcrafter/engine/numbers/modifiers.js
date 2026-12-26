// The FlatModifiers that count toward one statistic, with their adjustments, sorted into what always counts and what depends on the moment.
import { applies } from './actor.js'
import { evaluate } from '../rules/formula.js'
import { ATTRIBUTE_LABEL } from '../text/labels.js'

/** One of the engine's own lines with a `slug`, after the AdjustModifiers that name it. A suppressed one stays, struck. */
export function adjusted(actor, line, selectors, options = [], numbers = () => null) {
  if (!line.slug) return line
  let out = line
  for (const a of actor.adjustments.filter((x) => x.slug === line.slug && x.selectors.some((s) => selectors.includes(s))).sort((x, y) => x.order - y.order)) {
    if (applies(actor, a, options, numbers) !== true) continue
    const value = a.change(out.value)
    if (value !== out.value) out = { ...out, value, label: `${line.label} (${a.source})` }
  }
  return out
}

/**
 * @param stat { selectors, options, numbers(term), lookup(path)?, damageType? }: `lookup` answers "weapon.system.damage.dice"
 * @returns {{ lines: Line[], situational: Line[], extra: object[] }} `extra`: damage that isn't part of the hit's own (another type, splash, persistent)
 */
export function modifiersFor(actor, { selectors, options, numbers, lookup = () => null, damageType }) {
  const out = { lines: [], situational: [], extra: [] }
  const mine = (x) => x.selectors.some((s) => selectors.includes(s))
  const adjustments = actor.adjustments.filter(mine).sort((a, b) => a.order - b.order)
  for (const m of actor.modifiers) {
    if (!mine(m)) continue
    const given = m.formula ? evaluate(m.formula, lookup) : m.value
    if (given === null) continue
    const answer = applies(actor, m, options, numbers)
    if (answer === false) continue
    let [value, label] = [given, m.label]
    const maybe = []
    for (const a of adjustments) {
      if (a.slug !== m.slug) continue
      const holds = applies(actor, a, options, numbers)
      if (holds === true) { value = a.change(value); label = a.label || label } else if (holds === null) maybe.push(a)
    }
    if (!value && m.type !== 'ability' && !m.keepZero) continue
    const line = { label, value, type: m.type, entry: m.entry, modifier: true, ...(m.note && m.note !== label ? { note: m.note } : {}) }
    const apart = m.category || (m.damageType && damageType && m.damageType !== damageType)
    const what = [m.category === 'persistent' && 'persistent', m.damageType, m.category === 'splash' && 'splash', m.critical && 'on a critical hit'].filter(Boolean).join(' ')
    if (answer === null || m.critical) {
      out.situational.push({ ...line, label: [label, m.ability && m.type === 'ability' ? `(${ATTRIBUTE_LABEL[m.ability]} instead)` : what && `(${what})`].filter(Boolean).join(' ') })
      continue
    }
    if (apart) out.extra.push({ number: 0, faces: null, bonus: value, type: m.damageType || damageType, ...(m.category ? { category: m.category } : {}), from: label })
    else out.lines.push(m.type === 'ability' ? { ...line, label: `${ATTRIBUTE_LABEL[m.ability] || ''} (${label})`.trim() } : line)
    for (const a of maybe) if (a.change(value) !== value) out.situational.push({ ...line, label: a.source, value: a.change(value) - value })
  }
  return out
}
