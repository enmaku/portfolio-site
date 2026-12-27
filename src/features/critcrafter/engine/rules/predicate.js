// Foundry predicates: a list of statements that must all hold. A statement is a roll option ("class:fighter") or
// { and, or, nor, not, gte, gt, lte, lt, eq }. The answer is true, false, or null when it depends on something a build can't
// say (a target, a trait of an attack, a toggle at the table): those bonuses are listed as situational, never added.

/** Under one of these prefixes the engine knows every option a character has: one that isn't set is false, not unknown. */
export const KNOWN = ['ancestry:', 'heritage:', 'background:', 'class:', 'feat:', 'feature:', 'self:level', 'skill:', 'proficiency:', 'check:statistic:', 'check:type:', 'item:', 'unanswered', 'modifier:tag:', 'self:low-light-vision:', 'self:darkvision:', 'agile', 'alternate-amp', 'junction:', 'kinetic-gate:', 'own:', 'evolution:', 'centaur-speaker:', 'born-of-elements:', 'enhancement:', 'rune:', 'focus-tradition:', 'self:path-to-perfection:']

/** The roll options in play. `number(term)` answers "self:level" or "skill:athletics:rank", or null. */
export class Options {
  constructor(list = [], number = () => null, known = KNOWN) {
    this.set = new Set(list)
    this.lookup = number
    this.known = known
  }
  add(option) { this.set.add(option) }
  /** Every option under this prefix is known from here on. */
  close(prefix) { if (!this.known.includes(prefix)) this.known = [...this.known, prefix] }
  /** The same options with some more, for one statistic's or one item's question. */
  with(list, number = () => null) {
    const more = new Options([], (t) => number(t) ?? this.lookup(t), this.known)
    more.set = new Set([...this.set, ...list])
    return more
  }
  /** The same options but one. */
  without(option) { const less = this.with([]); less.set.delete(option); return less }
  /** true, false or null (can't tell). */
  has(option) {
    // Foundry also names a character's heritage "self:heritage:…".
    option = option.replace(/^self:(?=heritage:)/, '')
    if (this.set.has(option)) return true
    const at = option.lastIndexOf(':')
    const n = at > 0 ? this.lookup(option.slice(0, at)) : null
    if (n !== null) return n === Number(option.slice(at + 1))
    // Bare "deity" asks whether there is one already, which a build always knows; "deity:…" only once it has one.
    return option === 'deity' || this.known.some((k) => option.startsWith(k)) ? false : null
  }
  number(term) {
    if (typeof term === 'number') return term
    if (/^-?\d+$/.test(term)) return Number(term)
    const n = this.lookup(term)
    if (n !== null) return n
    for (const o of this.set) if (o.startsWith(term + ':') && /^-?\d+$/.test(o.slice(term.length + 1))) return Number(o.slice(term.length + 1))
    return null
  }
}

const COMPARE = { gte: (a, b) => a >= b, gt: (a, b) => a > b, lte: (a, b) => a <= b, lt: (a, b) => a < b, eq: (a, b) => a === b }
const not = (x) => (x === null ? null : !x)
const all = (xs) => (xs.includes(false) ? false : xs.includes(null) ? null : true)
const any = (xs) => (xs.includes(true) ? true : xs.includes(null) ? null : false)

function statement(s, options) {
  if (typeof s === 'string') return options.has(s)
  const [op] = Object.keys(s)
  if (COMPARE[op]) {
    const [a, b] = s[op].map((t) => options.number(t))
    return a === null || b === null ? null : COMPARE[op](a, b)
  }
  const list = [s[op]].flat().map((x) => statement(x, options))
  if (op === 'and') return all(list)
  if (op === 'or') return any(list)
  if (op === 'not' || op === 'nor') return not(any(list))
  if (op === 'nand') return not(all(list))
  if (op === 'xor') return list.includes(null) ? null : list.filter(Boolean).length === 1
  return null
}

const OPERATORS = ['and', 'or', 'nor', 'not', 'nand', 'xor', ...Object.keys(COMPARE)]
/** Whether every operator in a predicate is one the engine knows. */
export function supported(predicate) {
  return [predicate || []].flat().every((s) => typeof s === 'string' || (OPERATORS.includes(Object.keys(s)[0]) && (COMPARE[Object.keys(s)[0]] ? true : supported(Object.values(s)[0]))))
}

export function test(predicate, options) {
  if (!predicate) return true
  return all([predicate].flat().map((s) => statement(s, options)))
}
