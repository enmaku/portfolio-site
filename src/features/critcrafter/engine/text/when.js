// When a bonus that depends on play applies, worded from its rule element's predicate: "against Shove, Trip or Reposition",
// "while raging", "against giant or orc creatures". What the build already answers is left out.
import { test } from '../rules/predicate.js'
import { capital, words } from './labels.js'

const SMALL = new Set(['a', 'an', 'and', 'in', 'of', 'on', 'or', 'the', 'to'])
/** "make-an-impression" -> "Make an Impression". */
const name = (slug) => String(slug).replace(/[{}]/g, '').split(/[-_]/).map((w, i) => (i && SMALL.has(w) ? w : capital(w))).join(' ')
const plain = (slug) => words(slug).toLowerCase()
const either = (list, and = 'or') => (list.length < 2 ? list[0] : `${list.slice(0, -1).join(', ')} ${and} ${list.at(-1)}`)

/** Options whose words their slug doesn't say. */
const SAID = {
  'trap-finder': 'to find traps',
  'target:mark:mountain-strategy': 'against a creature that critically hit you',
  'self:armored': 'while wearing armor',
  'self:shield:raised': 'while your shield is raised',
  'inflicts:prone': 'against effects that would knock you prone',
  'forced-movement': 'against forced movement',
  'damaging-effect': 'against damaging effects',
  encounter: 'in an encounter',
  'self:effect:rage': 'while raging',
  'self:effect:panache': 'while you have panache',
  'self:effect:raise-a-shield': 'while your shield is raised',
  'maguss-analysis': "on Magus's Analysis checks against a creature you hit this turn",
  'origin:effect:exalted-reaction-desecrator': "against effects from enemies in your champion's aura",
  'implement:tome:equipped': 'while holding your tome',
  'terrain:favored': 'in your favored terrain',
}
/** Bookkeeping of the rules data itself, nothing that happens at the table. */
const INTERNAL = /^(dice:|modifier:|bonus:|damage:|check:substitution|two-hand-d|never$)/
/** A trait of an effect: "against poison effects". */
const EFFECTS = new Set(['acting', 'arcane', 'auditory', 'disease', 'divine', 'emotion', 'illusion', 'magical', 'mental', 'occult', 'poison', 'primal', 'sleep', 'visual'])

/** What an option is about: { group, text }. Options of one group share their lead words: "against giant or orc creatures". */
function atom(option) {
  if (SAID[option]) return { text: SAID[option] }
  if (option.startsWith('lighting:')) return { group: 'light', text: plain(option.slice('lighting:'.length)) }
  if (INTERNAL.test(option)) return null
  const [a, b, ...rest] = option.split(':')
  const last = rest.join(':')
  if (a === 'action' || (a === 'self' && b === 'action')) return { group: 'action', text: name(a === 'action' ? b : last.replace(/^slug:/, '')) }
  if (a === 'target' && b === 'trait') return { group: 'foe', text: last }
  if (a === 'target' && b === 'condition') return { group: 'state', text: last }
  if (a === 'target' && b === 'mark') return { text: `against your ${name(last)} target` }
  if (a === 'target' && b === 'mode') return { group: 'foe', text: last }
  if (a === 'target' && b === 'tag') return { group: 'foe', text: plain(last) }
  if (a === 'favored-terrain') return { text: `in ${plain(b)} terrain` }
  if (a === 'against' || a === 'save-against') return { text: `against ${plain(b)}` }
  if (a === 'origin' && b === 'trait') return last === 'trap' ? { text: 'against traps' } : { group: 'effect', text: last }
  if (a === 'self' && b === 'effect') return { text: `while ${name(last)} is in effect` }
  if (a === 'self' && b === 'condition') return { text: `while you are ${plain(last)}` }
  if (a === 'inflicts') return { text: `against effects that would make you ${plain(b)}` }
  if (EFFECTS.has(option)) return { group: 'effect', text: plain(option) }
  return { text: `when ${plain(option.replace(/[{}|:]+/g, ' '))} applies` }
}
const LEAD = {
  action: (list, defence) => `${defence ? 'against' : 'to'} ${either(list)}`,
  foe: (list) => `against ${either(list)} creatures`,
  state: (list) => `against ${/^[aeiou]/.test(list[0]) ? 'an' : 'a'} ${either(list)} target`,
  effect: (list) => `against ${either(list)} effects`,
  light: (list) => `in ${either(list)}`,
}

/** The statements of an "or" (or an "and"), those of one group under one lead. */
function join(parts, and, defence, named = '') {
  let out = []
  for (const p of parts) {
    const was = p.group && out.find((x) => x.group === p.group)
    if (was) was.list.push(p.text)
    else out.push(p.group ? { group: p.group, list: [p.text] } : { text: p.text })
  }
  // Actions the line's own label names ("Stylish Combatant (Tumble Through)") are not said twice.
  out = out.filter((x) => x.group !== 'action' || !x.list.every((a) => named.toLowerCase().includes(a.toLowerCase())))
  const said = out.map((x) => (x.group ? LEAD[x.group](x.list, defence) : x.text))
  return and ? said.join(' and ') : either(said)
}

/** A statement as parts still open, or nothing when the build answers it. */
function open(s, options, defence) {
  if (test([s], options) !== null) return []
  if (typeof s === 'string') return [atom(s)].filter(Boolean)
  const [op] = Object.keys(s)
  const list = [s[op]].flat()
  if (op === 'and') return list.flatMap((x) => open(x, options, defence))
  if (op === 'or') {
    const parts = list.flatMap((x) => open(x, options, defence))
    return parts.every((p) => p.group && p.group === parts[0].group) ? parts : [{ text: join(parts, false, defence) }]
  }
  if (op === 'not' || op === 'nor') {
    const said = whenText(list.length > 1 ? [{ or: list }] : list, options, defence)
    return said ? [{ text: `except ${said}` }] : []
  }
  const [a, b] = list
  if (a === 'hands-free') return [{ text: 'with a free hand' }]
  const within = typeof a === 'string' && /distance|range/.test(a) && typeof b === 'number'
  if (within && (op === 'lte' || op === 'lt')) return [{ text: a.includes('increment') ? `within range increment ${b}` : `against a target within ${b} feet` }]
  if (within) return [{ text: a.includes('increment') ? `beyond range increment ${b}` : `against a target ${b} feet or farther` }]
  return []
}

/**
 * @param options the Options of the statistic asked about
 * @param defence whether the statistic is one used against what happens to the character (AC, a save)
 * @param named the label the words will follow
 * @returns {string} '' when nothing is left to say
 */
export const whenText = (predicate, options, defence = false, named = '') => join([predicate || []].flat().flatMap((s) => open(s, options, defence)), true, defence, named)
