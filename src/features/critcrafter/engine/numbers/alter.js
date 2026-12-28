// Entries as the character's ItemAlterations leave them. An alteration names its target by `itemId` (a slug) or by `itemType` and a
// predicate; the entry it changes is a copy, and `altered` on it names what changed it. A published entry nobody alters is returned as it is.
import { favoredOptions } from '../deities.js'
import { inject, injectPredicate } from '../rules/inject.js'
import { test } from '../rules/predicate.js'
import { evaluate } from '../rules/formula.js'
import { optionLabel } from '../text/labels.js'

const FACES = [4, 6, 8, 10, 12]
export const stepDie = (faces, by) => FACES[Math.max(0, Math.min(FACES.length - 1, FACES.indexOf(faces) + by))] ?? faces
const ORDER = { multiply: 10, add: 20, subtract: 20, remove: 25, downgrade: 30, upgrade: 40, override: 50 }

const list = (now, v, mode) => (mode === 'add' ? [...new Set([...(now || []), v])] : mode === 'remove' || mode === 'subtract' ? (now || []).filter((x) => x !== v) : now)
function number(now, v, mode) {
  if (mode === 'override') return v
  if (mode === 'upgrade') return Math.max(now || 0, v)
  if (mode === 'downgrade') return Math.min(now ?? v, v)
  return (now || 0) + (mode === 'subtract' ? -v : v)
}
const at = (path, change) => (system, v, mode) => {
  const keys = path.split('.')
  const last = keys.pop()
  const holder = keys.reduce((o, k) => (o[k] ??= {}), system)
  holder[last] = change(holder[last], v, mode)
}
// What each of Foundry's properties is in an entry's data.
const PROPERTIES = {
  traits: at('traits.value', list),
  'other-tags': at('traits.otherTags', list),
  materials: at('materials', list),
  rarity: at('traits.rarity', (now, v) => v),
  'damage-type': at('damage.damageType', (now, v) => v),
  'damage-dice-faces': at('damage.die', (now, v, mode) => (now ? `d${v ? number(Number(now.slice(1)), v, mode) : stepDie(Number(now.slice(1)), mode === 'downgrade' ? -1 : 1)}` : now)),
  'runes-potency': at('bonus.value', number),
  'runes-striking': at('damage.dice', (now, v, mode) => number(now, v + 1, mode)),
  'range-increment': at('range', number),
  'area-size': at('area.value', number),
  area: at('area', (now, v) => v),
  'focus-point-cost': at('focusPointCost', number),
  'frequency-per': at('frequency.per', (now, v) => v),
  'frequency-max': at('frequency.max', number),
  bulk: at('bulk.value', number),
  category: at('category', (now, v) => v),
  strength: at('strength', number),
  'speed-penalty': at('speedPenalty', number),
  hardness: at('hardness', number),
  'ac-bonus': at('acBonus', number),
  name: null,
  description: null,
}
/** Text the bundle really holds: a localisation key or a link to something left out says nothing. Pieces with a predicate
 * (an amp, a heightened option, another spell's text) show when it doesn't say they don't apply. */
const texts = (value, options = null, injection = null) => [value].flat().map((v) => (typeof v === 'string' ? { text: v } : v))
  .filter((v) => v?.text && !/^(PF2E\.|\{item\|description\}|@UUID\[[^\]]*effects)/.test(v.text) && (!options || v.predicate === undefined || test(injectPredicate(v.predicate, injection), options) !== false))

export const isAlterable = (rule) => rule.property in PROPERTIES && (rule.property !== 'description' || texts(rule.value).length > 0)

const TYPE = { action: 'action', spell: 'spell', condition: 'condition' }
const typeOf = (entry) => entry.foundry?.type ?? TYPE[entry.category] ?? 'feat'
const slugOf = (entry) => entry.id.split(':')[1]

function optionsFor(actor, book, entry, state) {
  const die = entry.system.damage?.die
  const castActions = Number(entry.system.time?.value)
  return actor.options.with([...book.itemOptions(entry).set, ...favoredOptions(actor, entry), ...state, `item:id:${slugOf(entry)}`, ...(entry.givenBy ? [`item:id:${entry.givenBy}`] : []), ...(die ? [`item:damage:die:faces:${die.slice(1)}`] : []), ...(entry.system.damage?.damageType ? [`item:damage:type:${entry.system.damage.damageType}`] : [])],
    (t) => (t === 'item:level' || t === 'item:rank' ? entry.system.level?.value ?? 0 : t === 'item:cast:actions' ? (Number.isFinite(castActions) ? castActions : null) : null))
}

// The id Foundry gives the fist every character has.
const FOUNDRY_FIST = 'xxxxxxFISTxxxxxx'

function targets(a, actor, book, entry, injection, state) {
  if (a.itemId !== undefined) { const id = a.itemId === '{item|id}' ? slugOf(a.inst.entry) : a.itemId === FOUNDRY_FIST ? 'fist' : inject(a.itemId, injection); if (id !== slugOf(entry) && id !== entry.id && !state.includes(`item:id:${id}`)) return false }
  else if (a.itemType && a.itemType !== typeOf(entry)) return false
  return test(injectPredicate(a.predicate, injection), optionsFor(actor, book, entry, state)) === true
}

/** `state`: roll options of the thing carried besides its entry's ("item:equipped"). */
export function altered(actor, book, entry, state = []) {
  let copy = null
  const sorted = [...(actor.alterations || [])].sort((a, b) => (a.priority ?? ORDER[a.mode] ?? 50) - (b.priority ?? ORDER[b.mode] ?? 50))
  for (const a of sorted) {
    const injection = { inst: a.inst, actor: actor.data }
    if (!targets(a, actor, book, copy || entry, injection, state)) continue
    let value = a.value === undefined ? undefined : inject(a.value, injection)
    if (a.value !== undefined && value === undefined) continue // the choice it follows is still open
    if (typeof value === 'string' && /@|\(/.test(value) && a.property !== 'description') value = evaluate(value, actor.lookup)
    if (value === null) continue
    copy ??= { ...entry, system: structuredClone(entry.system), altered: [] }
    if (a.property === 'name') copy.name = optionLabel(value)
    else if (a.property === 'description') copy.added = [...(copy.added || []), ...texts(value, optionsFor(actor, book, copy, state), injection).map((v) => ({ text: v.text, from: a.inst.entry.name }))]
    else PROPERTIES[a.property](copy.system, value, a.mode)
    book.options.delete(copy) // the next alteration asks what this one made of it
    if (!copy.altered.includes(a.inst.entry.name)) copy.altered.push(a.inst.entry.name)
  }
  return copy || entry
}
