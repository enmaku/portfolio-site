// One entry's prerequisites against a character: each keeps its published text, with whether it holds (null: can't be told) and why.
import { test } from '../rules/predicate.js'
import { RANKS, ATTRIBUTE_LABEL, signed, skillName, capital, words } from '../text/labels.js'
import { optionOf } from '../rulebook.js'
import { prerequisiteOf } from './parse.js'
import { standingAt } from './standing.js'

export const UNREAD = "the editor can't check this; confirm it yourself"
const NONE = []
const textsOf = (entry) => entry.system.prerequisites?.value || NONE
export const predicatesOf = (book, entry) => textsOf(entry).map((p) => prerequisiteOf(book, p.value).predicate)

// Daily picks can't meet a permanent pick's prerequisites, and a later one can't meet an earlier one's (Player Core, "Improved Flexibility").
const tooLate = (build, slot) => build.slots.filter((s) => s.daily && s.id !== slot.id && !(s.daily < slot.daily)).map((s) => s.id)

// Versatile Performance: "you can use your proficiency rank in Performance to meet the prerequisites of skill feats that require
// a particular proficiency rank in Deception, Diplomacy, or Intimidation."
const STOOD_IN = ['skill:deception:rank', 'skill:diplomacy:rank', 'skill:intimidation:rank']
function forEntry(entry, standing) {
  if (!entry.system.traits?.value?.includes('skill') || !standing.has('feat:versatile-performance')) return standing
  return Object.create(standing, { number: { value: (term) => (STOOD_IN.includes(term) ? Math.max(standing.number(term), standing.number('skill:performance:rank')) : standing.number(term)) } })
}

/** @returns {{ code?: string, ok: true|false|null, text: string, why: string }[]} */
export function checkPrerequisites(build, entry, slot) {
  const texts = textsOf(entry)
  if (!texts.length) return NONE
  const standing = forEntry(entry, withStandIns(build.book, entry, standingAt(build, slot.level, [slot.id, ...tooLate(build, slot)])))
  return texts.map(({ value: text }, i) => {
    const { predicate } = prerequisiteOf(build.book, text)
    const ok = test(predicate, standing)
    if (ok) return { ok, text, why: met(predicate, { build, standing, slot }) }
    // The code tells "not met" from "not checked", so accepting one does not accept the other.
    const code = `prerequisite-${ok === null ? 'unchecked' : 'unmet'}:${i + 1}`
    return { code, ok, text, why: ok === null ? UNREAD : unmet(predicate, { build, standing, slot }) }
  })
}

/** The same character with a rank counted as another skill's, for the feats a stand-in covers. */
function withStandIns(book, entry, standing) {
  const rows = book.standIns.filter((r) => standing.has(r.from) && r.mentions.some((words) => (entry.description || '').includes(words)))
  if (!rows.length) return standing
  return standing.with([], (term) => {
    const by = rows.filter((r) => term === `skill:${r.skill}:rank`).map((r) => standing.number(`skill:${r.by}:rank`))
    return by.length ? Math.max(standing.number(term), ...by) : null
  })
}

/** Would a prerequisite that holds now stop holding without these slots' picks? */
export function leansOn(build, entry, slot, slots) {
  const own = [slot.id, ...tooLate(build, slot)]
  const [now, then] = [standingAt(build, slot.level, own), standingAt(build, slot.level, [...own, ...slots])]
  return predicatesOf(build.book, entry).some((p) => test(p, now) === true && test(p, then) !== true)
}

/* ---------- in words ---------- */
const partsOf = (p) => (p && typeof p === 'object' ? p.or || p.and || null : null)
/** The statements of a predicate that don't hold, "or" and "and" opened. */
export function failing(predicate, standing) {
  const parts = partsOf(predicate)
  return parts ? parts.filter((p) => test(p, standing) === false).flatMap((p) => failing(p, standing)) : [predicate]
}
const place = (slot) => `${slot.label} (level ${slot.level})`
const entriesOf = (build, option) => build.entries.filter((e) => optionOf(e.entry) === option)
const nameOf = (build, option) => {
  const [kind, slug] = option.split(':')
  const categories = { feature: ['classFeature', 'ancestryFeature'] }[kind] || [kind]
  return categories.map((c) => build.book.get(`${c}:${slug}`)).find(Boolean)?.name || words(option.split(':').pop())
}

function met(p, ctx) {
  const { build, standing, slot } = ctx
  if (typeof p === 'string') {
    const from = entriesOf(build, p).find((e) => e.level <= slot.level && e.home !== slot.id)
    if (!from) return `yes, at level ${slot.level}`
    const at = build.bySlot.get(from.home)
    if (at) return `from ${place(at)}`
    return from.parent ? `from ${from.parent.entry.name}` : `yours at level ${from.level}`
  }
  if (p.or) return met(p.or.find((x) => test(x, standing) === true), ctx)
  if (p.and) return p.and.map((x) => met(x, ctx)).join('; ')
  return figure(p, ctx) || `yes, at level ${slot.level}`
}

function unmet(p, ctx) {
  const { build, standing, slot } = ctx
  if (typeof p === 'string') return missing(p, ctx)
  const open = failing(p, standing)
  if (p.or && open.length > 1) {
    const late = open.map((x) => typeof x === 'string' && later(build, x, slot)).find(Boolean)
    if (late) return late
    const ranks = open.map((x) => rankIn(x, standing))
    if (ranks.every(Boolean)) {
      const best = ranks.reduce((a, b) => (b.rank > a.rank ? b : a))
      return best.rank ? `${best.words} at best at level ${slot.level}` : `untrained in all of them at level ${slot.level}`
    }
    return `none of these by level ${slot.level}`
  }
  if (partsOf(p)) return [...new Set(open.map((x) => unmet(x, ctx)))].join('; ')
  return figure(p, ctx) || `not so at level ${slot.level}`
}

const later = (build, option, slot) => {
  const e = entriesOf(build, option).find((x) => x.level > slot.level)
  if (!e) return null
  const at = build.bySlot.get(e.home)
  return `${e.entry.name} comes ${at ? `at ${place(at)}` : `at level ${e.level}`}, after this level ${slot.level} choice`
}
function missing(option, { build, slot }) {
  const late = later(build, option, slot)
  if (late) return late
  const [kind, slug] = option.split(':')
  if (kind === 'self' || kind === 'sense' || kind === 'speed' || kind === 'language' || kind === 'divine-font' || kind === 'deity') return `not so at level ${slot.level}`
  if (kind === 'heritage') { const now = build.entries.find((e) => e.entry.category === 'heritage'); return now ? `your heritage is ${now.entry.name}` : 'no heritage chosen yet' }
  if (kind === 'class') { const now = build.entries.find((e) => e.entry.category === 'class'); return now ? `your class is ${now.entry.name}` : 'no class chosen yet' }
  if (kind === 'chosen') return 'not chosen'
  return `you don't have ${nameOf(build, `${kind}:${slug}`)} by level ${slot.level}`
}

/** A statement about a rank: { rank, words: "Trained in Medicine" }, or null. */
function rankIn(p, standing) {
  const key = p?.gte?.[0].match(/^(.+):rank$/)?.[1]
  if (!key) return null
  const rank = standing.number(p.gte[0])
  const [group, ...rest] = key.split(':')
  const id = rest.join(':')
  const what = key === 'skill:lore' ? 'any Lore' : group === 'skill' ? skillName(id) : group === 'save' ? capital(id) : group === 'weapon' ? (id.startsWith('base:') ? `${words(id.slice(5)).toLowerCase()}s` : 'any such weapon')
    : group === 'proficiency' ? { unarmored: 'unarmored defense', unarmed: 'unarmed attacks', light: 'light armor', medium: 'medium armor', heavy: 'heavy armor' }[id] || `${id} weapons` : capital(key)
  return { rank, words: `${RANKS[rank]} in ${what}` }
}
/** A statement about a number, as it stands. */
function figure(p, { build, standing, slot }) {
  const ranked = rankIn(p, standing)
  const at = ` at level ${slot.level}`
  if (ranked) {
    const id = p.gte[0].match(/^skill:(.+):rank$/)?.[1]
    const raise = ranked.rank < p.gte[1] && build.slots.find((s) => s.kind === 'skill' && s.level > slot.level && build.character.slots[s.id]?.value === id)
    return ranked.words + at + (raise ? `; ${place(raise)} raises it too late` : '')
  }
  const term = (p.gte || p.lte)?.[0]
  if (!term) return null
  const n = standing.number(term)
  if (term === 'sneak-attack-dice') return n ? `sneak attack ${n}d${at}` : `no sneak attack${at}`
  if (term.startsWith('attribute:')) return `${ATTRIBUTE_LABEL[term.slice(10)]} ${signed(n)}${at}`
  if (term === 'languages') return `${n} known${at}`
  if (term === 'prepared-tactics') return `you can prepare ${n}${at}`
  if (term === 'class-hp') return `your class gives ${n}`
  if (term.startsWith('with-trait:')) return n ? `${n}${at}` : `none${at}`
  return null
}
