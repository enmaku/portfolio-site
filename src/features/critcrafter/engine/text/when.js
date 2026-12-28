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
  'self:shield:equipped': 'while wielding a shield',
  'shield-implement:equipped': 'while holding your shield implement',
  'light-lantern-implement': 'in the light of your lantern',
  'coloration-matches': 'while your coloration matches your surroundings',
  'marked-for-death': 'against your mark for death',
  'alchemist-goggles-failure': 'after failing to hit with an alchemical bomb',
  'member-of-your-faith': 'with members of your faith',
  'mapped-area': 'in an area you have mapped',
  'known-liar': 'against a known liar',
  playing: 'while playing your instrument',
  orating: 'while orating',
  singing: 'while singing',
  'performing-comedy': 'while performing comedy',
  finisher: 'on a finisher',
  unarmed: 'with unarmed attacks',
  initiative: 'on initiative rolls',
  attack: 'on attacks',
  'attack:ranged': 'against ranged attacks',
  'on-all-fours': 'while on all fours',
  'act-against-will': 'against effects that would make you act against your will',
  'to-avoid-danger': 'to avoid danger',
  'demoralized-by-you': 'against creatures you have demoralized',
  'used-diverse-mystery': 'after using Diverse Mystery',
  'dual-handed-assault': 'with Dual-Handed Assault',
  'commanders-banner': "with Commander's Banner",
  deception: 'when using Deception',
  perception: 'when using Perception',
  scamper: 'while scampering',
  'target:audible': 'against a creature you can hear',
  'with-subsist': 'when you Subsist',
  'primary-check': 'on a primary check',
  'secondary-check': 'on a secondary check',
  'voice-only': 'when only your voice is used',
  'own-blood': 'when crafting with your own blood',
  'thorough-search': 'when searching thoroughly',
  'ancient-history': 'on ancient history',
  'minute-details': 'on minute details',
  'lit-torch': 'while your torch is lit',
  'locate-food-or-drink': 'to locate food or drink',
  'secret-doors-or-traps': 'to find secret doors or traps',
  'kyonin-elves': 'with elves of Kyonin',
  'dongun-ally': 'with an ally from Dongun Hold',
  'volley-30': 'with a volley 30 weapon',
  'reload-0': 'with a reload 0 weapon',
  'target-bears-rune': 'against a target that bears your rune',
  'fey-dragonet-wing-color': 'where your wing color blends in',
  'gourd-head': 'against what is hidden in your gourd head',
  'right-hand-blood': 'with blood in your right hand',
  'tome-adept-success': "after your tome's Recall Knowledge succeeds",
  'paragon-tome-initiative': 'with the paragon benefit of your tome',
  'time-curse-defend-against': 'when you defend against your time curse',
  'defend-against-magic': 'when defending against magic',
  'unusual-stonework': 'on unusual stonework',
  'impersonate-self': 'when impersonating your own kind',
  'impersonate-human-self': 'when impersonating a human',
  'digging-wedge-active': 'while your digging wedge is in use',
}
/** Options whose slug is a plural-less noun of what the bonus is against. */
const HARM = { trap: 'traps', hazard: 'hazards', 'environmental-hazard': 'environmental hazards', snare: 'snares' }
/** Families of options: the slug after the prefix, worded. */
const FAMILY = [
  [/^armor:id:/, () => 'in your innovation armor'],
  [/^target:effect:taunt:/, () => 'against a creature you have taunted'],
  [/^divine-spark:\{/, () => 'while your divine spark is in your chosen ikon'],
  [/^divine-spark:(.+)$/, (x) => `while your divine spark is in ${name(x)}`],
  [/^implement:([^:]+):equipped$/, (x) => `while holding your ${plain(x)}`],
  [/^armor-innovation:(.+)$/, (x) => `in your ${plain(x)}`],
  [/^(?:lethal-result|check:outcome):(.+)$/, (x) => `on a ${plain(x)}`],
  [/^terrain:.*\{/, () => 'in your chosen terrain'],
  [/^terrain:(.+)$/, (x) => `in ${plain(x)} terrain`],
  [/^(?:origin|target):deity:slug:(.+)$/, (x) => `against followers of ${name(x)}`],
  [/^change-shape:(.+)$/, (x) => `in your ${plain(x)} shape`],
  [/^spellcasting:\{/, () => 'with spells of your chosen tradition'],
  [/^spellcasting:(.+)$/, (x) => `with ${plain(x)} spells`],
]
/** Bookkeeping of the rules data itself, nothing that happens at the table. */
const INTERNAL = /^(dice:|modifier:|bonus:|damage:|check:substitution|two-hand-d|never$)/
/** A trait of an effect: "against poison effects". */
const EFFECTS = new Set(['acting', 'arcane', 'auditory', 'disease', 'death', 'divine', 'emotion', 'illusion', 'magical', 'mental', 'occult', 'poison', 'primal', 'sleep', 'visual',
  'linguistic', 'plant', 'sonic', 'void', 'wood'])

/** What an option is about: { group, text }. Options of one group share their lead words: "against giant or orc creatures". */
function atom(option) {
  if (SAID[option]) return { text: SAID[option] }
  if (option.startsWith('lighting:')) return { group: 'light', text: plain(option.slice('lighting:'.length)) }
  if (INTERNAL.test(option)) return null
  if (HARM[option]) return { group: 'harm', text: HARM[option] }
  for (const [pattern, say] of FAMILY) {
    const found = pattern.exec(option)
    if (found) return { text: say(found[1]) }
  }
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
  // Most other hyphenated slugs are the name of the feat or item that gives the bonus.
  if (/^[a-z0-9]+(-[a-z0-9]+)+$/.test(option)) return { text: `with ${name(option)}` }
  return { text: `when ${plain(option.replace(/[{}|:]+/g, ' '))} applies` }
}
const LEAD = {
  action: (list, defence) => `${defence ? 'against' : 'to'} ${either(list)}`,
  foe: (list) => `against ${either(list)} creatures`,
  state: (list) => `against ${/^[aeiou]/.test(list[0]) ? 'an' : 'a'} ${either(list)} target`,
  effect: (list) => `against ${either(list)} effects`,
  light: (list) => `in ${either(list)}`,
  harm: (list) => `against ${either(list)}`,
}
const SIZE = ['Tiny', 'Small', 'Medium', 'Large', 'Huge', 'Gargantuan']
/** A comparison of something only play answers, or '' when there are no words for it. */
function compared(op, a, b) {
  const atLeast = op === 'gte' || op === 'gt'
  const n = Number(b) + (op === 'gt' ? 1 : op === 'lt' ? -1 : 0)
  if (a === 'self:condition:cursebound' && atLeast) return `while cursebound ${n} or higher`
  if (a === 'hp-percent' && !atLeast && Number(b) === 50) return 'at half your Hit Points or fewer'
  if (a === 'map:increases' && atLeast && n === 1) return 'with a multiple attack penalty'
  if (a === 'target:size' && atLeast && SIZE[n]) return `against a ${SIZE[n]} or larger creature`
  if (a === 'target:level' && b === 'self:level' && op === 'lte') return 'against a creature of your level or lower'
  return ''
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
  const worded = compared(op, a, b)
  return worded ? [{ text: worded }] : []
}

/**
 * @param options the Options of the statistic asked about
 * @param defence whether the statistic is one used against what happens to the character (AC, a save)
 * @param named the label the words will follow
 * @returns {string} '' when nothing is left to say
 */
export const whenText = (predicate, options, defence = false, named = '') => join([predicate || []].flat().flatMap((s) => open(s, options, defence)), true, defence, named)
