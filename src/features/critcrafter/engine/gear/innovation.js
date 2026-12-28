// An inventor's weapon or armor innovation (Guns & Gears (Remastered) pg. 17). The innovation itself is an entry; the thing it is, is
// an item of that kind in the inventory, the one in use first. Modifications, Offensive Boost and the runes all follow that item.
import { hasTrait, isThrown } from './items.js'
import { LIGHT_MORTAR, MORTAR_UID } from './lightMortar.js'

const INNOVATIONS = { 'classFeature:weapon-innovation': 'weaponInnovation', 'classFeature:armor-innovation': 'armorInnovation' }

const inUseFirst = (gear, id) => { const mine = gear.filter((g) => g.id === id); return mine.find((g) => g.held > 0 || g.worn) || mine[0] }

// Dual-Form Weapon (Guns & Gears (Remastered) pg. 26): the one innovation item is one of two weapons, its Bulk always the greater of the
// two. Which it is now is a choice made on the item ("configuration"); its own id stays the first weapon's.
export const DUAL_FORM = 'feat:dual-form-weapon'

/** The two weapons a character's dual-form innovation switches between, as its stored choices say, or null. */
function formsOf({ slots, level }, book) {
  const stored = Object.entries(slots || {})
  const dual = stored.find(([, s]) => s.value?.id === DUAL_FORM && (s.level ?? 0) <= level)?.[1]
  const first = book.get(stored.find(([id]) => id.endsWith(':weaponInnovation'))?.[1].value?.id)
  const second = book.get(dual?.value.selections?.secondConfiguration)
  return first && second && first !== second ? [first, second] : null
}

/** The items with the innovation as it is configured. `shape` reads again what of an item follows its entry. */
export function configured(items, character, book, shape) {
  const forms = formsOf(character, book)
  const own = forms && inUseFirst(items, forms[0].id)
  if (!own) return items
  const now = forms[own.selections.configuration === forms[1].id ? 1 : 0]
  const bulk = Math.max(...forms.map((e) => e.system.bulk?.value || 0))
  const entry = { ...now, system: { ...now.system, bulk: { ...now.system.bulk, value: bulk } } }
  return items.map((g) => (g === own ? { ...g, ...shape(entry, g), forms: forms.map((e) => ({ value: e.id, label: e.name })) } : g))
}

/** Whether this gear item is the innovation in its second configuration. */
export const isSecondForm = (g) => !!g?.forms && g.entry.id === g.forms[1].value

/** @returns {{ flag: string, uid: string } | null} the gear item the innovation is, among the entries given. */
export function innovationItem(entries, gear) {
  const inst = entries.find((e) => INNOVATIONS[e.entry.id] || e.entry.id === LIGHT_MORTAR)
  if (!inst) return null
  // The light mortar is a siege weapon the character operates, not an inventory item: its own row (numbers/stats/lightMortar.js).
  if (inst.entry.id === LIGHT_MORTAR) return { flag: 'lightMortarInnovation', uid: MORTAR_UID }
  const flag = INNOVATIONS[inst.entry.id]
  const id = inst.selections?.[flag] ?? inst.selected?.[flag]
  const found = inUseFirst(gear, id)
  return found ? { flag, uid: found.uid } : null
}

const isModification = (e) => !!e.entry.system.traits?.otherTags?.includes('weapon-innovation-modification')
/** Whether an entry is in force: each configuration of a dual-form weapon has its own modifications. */
export const inForm = (inst, second) => (inst.form ? second : !(second && isModification(inst)))

/**
 * The build's roll options with the second configuration in the weapon's place: its weapon's, and its modifications'. `gained` is
 * build.gained; a predicate about a modification answers for that configuration's set.
 */
export function secondFormOptions(set, gained, book, weapon) {
  const gone = new Set(gained.filter((g) => !g.inst.form && isModification(g.inst)).map((g) => g.option))
  return [
    ...[...set].filter((o) => !gone.has(o) && !o.startsWith('weapon-innovation:')), ...weaponInnovationOptions(book, weapon),
    ...gained.filter((g) => g.inst.form).map((g) => g.option),
  ]
}

/** What the plan asks about a weapon innovation ("weapon-innovation:melee"): read from the weapon chosen, owned or not. */
export function weaponInnovationOptions(book, weapon) {
  const { range, damage, usage } = weapon.system
  const own = [...book.itemOptions(weapon).set].map((o) => o.replace(/^item:/, ''))
  return [
    ...own, range ? 'ranged' : 'melee', ...(isThrown(weapon) ? ['thrown'] : []), ...(damage?.damageType ? [`damage:type:${damage.damageType}`] : []),
    `usage:hands:${usage?.value === 'held-in-two-hands' ? 2 : 1}`, ...(hasTrait(weapon, 'two-handed') ? ['trait:two-handed'] : []),
  ].map((o) => `weapon-innovation:${o}`)
}
