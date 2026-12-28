// What a piece of equipment is, read from its bundle entry.
const traits = (entry) => entry.system.traits?.value || []
export const hasTrait = (entry, trait) => traits(entry).includes(trait)
/** The part after a trait's name: "two-hand-d8" gives "d8", "volley-30" gives "30"; null without the trait. */
export const traitValue = (entry, trait) => traits(entry).find((t) => t.startsWith(`${trait}-`))?.slice(trait.length + 1) ?? null

/**
 * How it is used: 'weapon' | 'armor' | 'shield' | 'held' (a wand, a tool: it takes hands but has no Strike) | 'item'.
 * Handwraps are worn and a companion's barding isn't the character's armor. Consumables other than wands are used up, not kept in hand.
 */
export function kindOf(entry) {
  if (!entry) return 'item'
  const { type } = entry.foundry
  const { usage, category } = entry.system
  if (type === 'weapon') return /^worn/.test(usage?.value) ? 'item' : 'weapon'
  if (type === 'armor') return /barding/.test(category) || hasTrait(entry, 'barding') ? 'item' : 'armor'
  if (type === 'shield') return 'shield'
  return /^held/.test(usage?.value) && (type === 'equipment' || category === 'wand') ? 'held' : 'item'
}

/** Torches, chalk and what is used up share a row with a quantity; everything else has a row each (owner, #673). Wands and staves never stack. */
export function isStackable(entry) {
  if (!entry || hasTrait(entry, 'wand') || hasTrait(entry, 'staff')) return false
  const { type } = entry.foundry
  return type === 'ammo' || ((type === 'consumable' || type === 'weapon') && hasTrait(entry, 'consumable')) || ['equipment:torch', 'equipment:chalk'].includes(entry.id)
}
/**
 * A named magic weapon, armor or shield, not a plain one with runes. The data marks most with `specific`; some of those have no magical
 * trait or base item (Blackaxe, Serithtial), and some named items, staves among them, have no mark.
 */
export const isSpecific = (entry) => !!entry?.system.specific || (!!entry?.system.baseItem && hasTrait(entry, 'magical') && entry.id !== `equipment:${entry.system.baseItem}`)
/** An apex item grants its attribute only to the character who invested it, so it is invested whatever its traits list (GM Core, "Apex Items"). */
export const isInvestable = (entry) => !!entry && (hasTrait(entry, 'invested') || hasTrait(entry, 'apex'))
/**
 * What a container holds and hides: { capacity, ignored, extradimensional }, null for anything else.
 * A backpack that hides Bulk but gives no capacity holds any amount: `capacity` is then null (#907, Chair Storage).
 */
export function containerOf(entry) {
  if (entry?.foundry.type !== 'backpack') return null
  const capacity = entry.system.bulk.capacity || null
  const ignored = entry.system.bulk.ignored || 0
  if (!capacity && !ignored) return null
  const extradimensional = hasTrait(entry, 'extradimensional')
  return { capacity, ignored: extradimensional ? 0 : ignored, extradimensional }
}
export const hasWornUsage = (entry) => /^worn/.test(entry?.system.usage?.value)
/** Worn, but not as armor: a container, a worn magic item. */
export const isWearable = (entry) => !!entry && kindOf(entry) === 'item' && (!!containerOf(entry) || hasWornUsage(entry) || isInvestable(entry))

/** Bombs and splash weapons aren't thrown weapons with the thrown trait: Strength doesn't add to them (Player Core, "Splash"). */
export const isThrown = (entry) => !hasTrait(entry, 'splash') && (hasTrait(entry, 'thrown') || traitValue(entry, 'thrown') !== null)

/** Hands to use it. A bow is held in one hand but takes the other to shoot ("1+", Player Core, "Hands"). */
export const handsFor = (entry) => (/two-hands|one-plus-hands/.test(entry?.system.usage?.value) ? 2 : 1)
/** A weapon with the two-hand trait works in one hand, and in two with a bigger die. */
export const canRegrip = (entry) => !!entry && kindOf(entry) === 'weapon' && handsFor(entry) === 1 && traitValue(entry, 'two-hand') !== null
/** Strapped to the forearm: it takes a hand only while raised (Player Core, "Buckler"). */
export const isBuckler = (entry) => entry?.system.baseItem === 'buckler'
