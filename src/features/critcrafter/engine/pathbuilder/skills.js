// The skills of an export: what the character gets by itself comes from the engine's own build, and the solver (search.js)
// fills the choices that are left: skills to train, skill increases, and the skills a feat or a background asks for.
import { SKILLS, loreId, isLore } from '../text/labels.js'
import { isSkillChoice, skillOf } from './choices.js'
import { countOf } from '../build/kinds/skills.js'
import { predicatesOf } from '../prerequisites/check.js'
import { MAX_LEVEL } from '../build/levels.js'
import { solve } from './search.js'

/** The final ranks by skill id. Pathbuilder writes twice the rank. */
function targetsOf(build) {
  const target = {}
  for (const id of Object.keys(SKILLS)) target[id] = Math.floor((build.proficiencies[id] || 0) / 2)
  for (const [name, value] of build.lores || []) {
    if (!name || name === 'None') continue
    const id = loreId(name)
    target[id] = Math.max(target[id] || 0, Math.floor((value || 0) / 2))
  }
  return target
}

/** The engine's ids matched to the export's, whatever the capitals of a Lore. */
const namer = (target) => {
  const byKey = new Map(Object.keys(target).map((id) => [id.toLowerCase(), id]))
  return (id) => byKey.get(id.toLowerCase()) || id
}

/** The ranks entries give by themselves at each level: `view` is of a character with no skill picked. */
function fixedRanks(view, level, name) {
  return Array.from({ length: level }, (_, i) => Object.fromEntries(Object.entries(view.build.at(i + 1).skills).filter(([, r]) => r).map(([id, r]) => [name(id), r])))
}

const COMPARISONS = { gte: (a, b) => a >= b, gt: (a, b) => a > b, lte: (a, b) => a <= b, lt: (a, b) => a < b, eq: (a, b) => a === b }
const skillTerm = (term) => typeof term === 'string' && term.startsWith('skill:') && term.endsWith(':rank') && term.length > 12 ? term.slice(6, -5) : null
const all = (values) => values.includes(false) ? false : values.includes(null) ? null : true
const any = (values) => values.includes(true) ? true : values.includes(null) ? null : false

/** A feat prerequisite predicate evaluated only against skill ranks (the other terms can't be told here). */
function compileSkillPredicate(predicate) {
  if (!predicate) return () => true
  const numberOf = (term) => {
    if (typeof term === 'number') return () => term
    if (typeof term !== 'string') return () => null
    if (/^-?\d+$/.test(term)) { const n = Number(term); return () => n }
    const skill = skillTerm(term)
    if (!skill) return () => null
    return (rankOf) => { const n = rankOf(skill); return n === null || n === undefined ? null : n }
  }
  const statement = (s) => {
    if (typeof s === 'string') {
      const text = s.replace(/^self:(?=heritage:)/, '')
      if (text === 'deity') return () => false
      if (!text.startsWith('skill:')) return () => null
      const at = text.lastIndexOf(':')
      if (at <= 0) return () => false
      const prefix = text.slice(0, at)
      const want = Number(text.slice(at + 1))
      const skill = skillTerm(prefix)
      if (!skill) return () => false
      return (rankOf) => { const n = rankOf(skill); return n === null || n === undefined ? null : n === want }
    }
    const [op] = Object.keys(s)
    if (COMPARISONS[op]) {
      const [a, b] = s[op].map(numberOf)
      return (rankOf) => { const x = a(rankOf), y = b(rankOf); return x === null || y === null ? null : COMPARISONS[op](x, y) }
    }
    const list = [s[op]].flat().map(statement)
    if (op === 'and') return (rankOf) => all(list.map((f) => f(rankOf)))
    if (op === 'or') return (rankOf) => any(list.map((f) => f(rankOf)))
    if (op === 'not' || op === 'nor') return (rankOf) => { const x = any(list.map((f) => f(rankOf))); return x === null ? null : !x }
    if (op === 'nand') return (rankOf) => { const x = all(list.map((f) => f(rankOf))); return x === null ? null : !x }
    if (op === 'xor') return (rankOf) => { const vals = list.map((f) => f(rankOf)); return vals.includes(null) ? null : vals.filter(Boolean).length === 1 }
    return () => null
  }
  const list = [predicate].flat().map(statement)
  return (rankOf) => all(list.map((f) => f(rankOf)))
}

/** The prerequisites on skill ranks of the feats in play, where the final ranks meet them. */
function requirements(view, level, target) {
  const out = []
  for (const e of view.build.entries) {
    if (e.entry.category !== 'feat' || e.level > level) continue
    for (const predicate of predicatesOf(view.book, e.entry)) {
      if (!JSON.stringify(predicate ?? '').includes('"skill:')) continue
      const evaluate = compileSkillPredicate(predicate)
      const meets = (rankOf) => evaluate(rankOf) !== false
      if (meets((s) => target[s] || 0)) out.push({ type: 'require', level: e.level, meets })
    }
  }
  return out
}

function eventsOf(reading, view, target) {
  const name = namer(target)
  const { build } = view
  const { level } = reading.c
  const fixed = fixedRanks(view, level, name)
  const required = requirements(view, level, target)
  const events = []
  let spare = 0
  for (let l = 1; l <= level; l++) {
    events.push({ type: 'fixed', level: l, ranks: fixed[l - 1] })
    for (const slot of build.slots) {
      if (slot.level !== l || slot.dormant || reading.c.slots[slot.id]) continue
      if (slot.kind === 'skills') { const count = countOf(build, slot); spare += count; if (count > 0) events.push({ type: 'pick', level: l, slot: slot.id, count }) }
      if (slot.kind === 'skill') { spare++; events.push({ type: 'increase', level: l, slot: slot.id, among: slot.among?.map(name) }) }
    }
    events.push(...required.filter((r) => r.level === l))
  }
  return { events, fixed, spare }
}

/** Ranks the rules give that the export doesn't show. */
function differences(fixed, target) {
  const last = fixed.at(-1) || {}
  return Object.entries(last).filter(([id, r]) => r > (target[id] || 0)).map(([skill, rank]) => ({ skill, rules: rank, pathbuilder: target[skill] || 0 }))
}

function attempt(reading, target) {
  const view = reading.view
  const { events, fixed, spare } = eventsOf(reading, view, target)
  // Where the rules give more than the export shows, the plan aims for what the rules give.
  const aim = { ...target }
  for (const [id, r] of Object.entries(fixed.at(-1) || {})) if (aim[id] > 0 || r > 0) aim[id] = Math.max(aim[id] || 0, r)
  const found = solve(events, aim)
  const short = Object.values(found.short).reduce((t, n) => t + n, 0)
  return { found, fixed, spare, score: short * 1000 + found.skipped }
}

/** The choices of a skill inside entries that are still open, one at a time: the answer that leaves the least unexplained. */
function entryChoices(reading, target) {
  const guessed = []
  const tried = new Set()
  for (let n = 0; n < MAX_LEVEL * 2; n++) {
    const view = reading.view
    const slot = view.build.slots.find((s) => s.kind === 'choice' && !s.dormant && s.level <= reading.c.level && !tried.has(s.id) && !reading.c.slots[s.id.split('#')[0]]?.value?.selections?.[s.flag] && isSkillChoice(s))
    if (!slot) return guessed
    tried.add(slot.id)
    const name = namer(target)
    const offered = slot.custom === 'lore' ? Object.keys(target).filter(isLore).map((id) => ({ id, value: id })) : slot.options().map((o) => ({ id: o.id ?? o.value, value: o.value }))
    if (slot.trains) offered.push(...Object.keys(target).filter(isLore).map((id) => ({ id, value: id })))
    const given = view.build.at(reading.c.level).skills
    const has = (o) => Object.entries(given).some(([id, r]) => r && name(id) === name(skillOf(o.value)))
    const candidates = offered.filter((o, i) => target[name(skillOf(o.value))] > 0 && offered.findIndex((x) => x.id === o.id) === i)
      // What nothing else gives, and the least raised, which leaves the free picks the most room.
      .sort((a, b) => has(a) - has(b) || target[name(skillOf(a.value))] - target[name(skillOf(b.value))] || String(a.value).localeCompare(String(b.value)))
    if (!candidates.length) continue
    const before = reading.c
    let best = null
    for (const o of candidates) {
      reading.c = before
      reading.choose(slot.id, o.id, view)
      const { score, fixed } = attempt(reading, target)
      // More than the export shows would be a choice it can't have made.
      const over = differences(fixed, target).length
      if (!best || over * 10000 + score < best.score) best = { score: over * 10000 + score, character: reading.c }
      if (best.score === 0) break
    }
    reading.c = best.character
    guessed.push(slot.id)
  }
  return guessed
}

export function skillPlan(reading) {
  const target = targetsOf(reading.build)
  const guessed = entryChoices(reading, target)
  let result
  // What is picked can open a choice (a skill to train instead of one already trained), so look again.
  for (let round = 0; round < 3; round++) {
    result = attempt(reading, target)
    const { picks, increases } = result.found
    const answers = [...Object.entries(picks), ...Object.entries(increases)]
    if (!answers.length) break
    for (const [slot, value] of answers) { reading.choose(slot, value); guessed.push(slot) }
  }
  reading.spare = guessedEmpty(reading)
  const last = reading.view.build.at(reading.c.level).skills
  const name = namer(target)
  const got = Object.fromEntries(Object.entries(last).map(([id, r]) => [name(id), r]))
  const short = Object.fromEntries(Object.entries(target).map(([id, r]) => [id, r - (got[id] || 0)]).filter(([, d]) => d > 0))
  return { guessed, short, differs: Object.entries(got).filter(([id, r]) => r > (target[id] || 0)).map(([skill, rank]) => ({ skill, rules: rank, pathbuilder: target[skill] || 0 })) }
}

/** Whether a skill choice is left empty: then missing ranks are picks the export leaves unmade. */
function guessedEmpty(reading) {
  return reading.view.plan.some((s) => s.level <= reading.c.level && s.status === 'todo' && (s.kind === 'skill' || s.kind === 'skills' || s.kind === 'choice'))
}
