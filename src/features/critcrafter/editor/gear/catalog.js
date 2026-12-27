// The item list the gear screens read, made from the rules bundle: one entry per published item, in the shape the picker, the item dialog and
// the toy rune rules use. Prices are in copper pieces. Bulk: a number, 0.1 for light, 0 for negligible.
import { damageText, isSpecific, isStackable } from '../../engine/index.js'
import { rules } from '../rules/rules.js'
import { plainText } from '../store/plainText.js'

export const CATS = ['Weapons', 'Armor', 'Shields', 'Worn items', 'Held items', 'Consumables', 'Staves and wands', 'Adventuring gear']
const COPPER = { pp: 1000, gp: 100, sp: 10, cp: 1 }
const TYPE = { slashing: 'S', piercing: 'P', bludgeoning: 'B' }

const lists = new WeakMap()
function read() {
  const bundle = rules.bundle.value
  if (!bundle) return { all: [], byId: {}, byName: {} }
  if (!lists.has(bundle)) {
    const all = bundle.entries.filter(isGear).map(infoOf)
    lists.set(bundle, { all, byId: Object.fromEntries(all.map((x) => [x.id, x])), byName: Object.fromEntries(all.map((x) => [x.name, x])) })
  }
  return lists.get(bundle)
}
export const catalog = () => read().all
/** One entry by id, or undefined for one the rules don't have. */
export const itemInfo = (id) => read().byId[id]
export const itemNamed = (name) => read().byName[name]

// Runes are etched from the Runes dialog (#735), and coins are money. A kit is bought or added as one, and arrives as what is in it.
const isGear = (e) => e.category === 'equipment' && e.system.category !== 'coin' && !/^etched/.test(e.system.usage?.value)

function categoryOf({ foundry: { type }, system: { traits, usage, level } }, invested) {
  const has = (t) => traits?.value?.includes(t)
  if (has('staff') || has('wand')) return 'Staves and wands'
  if (type === 'weapon') return 'Weapons'
  if (type === 'armor') return 'Armor'
  if (type === 'shield') return 'Shields'
  if (type === 'ammo' || (type === 'consumable' && has('consumable'))) return 'Consumables'
  const magic = level?.value > 0
  if (invested || (/^worn/.test(usage?.value) && magic) || (type === 'backpack' && magic)) return 'Worn items'
  return /^held/.test(usage?.value) && magic ? 'Held items' : 'Adventuring gear'
}

/** "thrown-10" as the books write it: "thrown 10 ft". */
export const traitText = (t) => t.replace(/^(thrown|volley)-(\d+)$/, '$1 $2 ft').replace(/^versatile-([a-z])$/, (_, x) => `versatile ${x.toUpperCase()}`).replace(/-(d\d+)$/, ' $1')
const price = ({ value = {}, per = 1 } = {}) => Math.ceil(Object.entries(value).reduce((t, [coin, n]) => t + n * COPPER[coin], 0) / per)

function infoOf(entry) {
  const { id, name, title, foundry: { type }, system: s } = entry
  const traits = (s.traits?.value || []).map(traitText)
  const invested = traits.includes('invested')
  const cat = id === 'equipment:runestone' ? 'Adventuring gear' : categoryOf(entry, invested)
  const info = {
    entry, kit: type === 'kit', id, name, cat, lvl: s.level?.value || 0, price: price(s.price), bulk: s.bulk?.value || 0, traits, rarity: s.traits?.rarity || 'common', src: title,
    get fx() { return plainText(entry) },
    usage: /^worn/.test(s.usage?.value) ? s.usage.value.replace(/^worn(?=\w)/, 'worn ').replace(/-/g, ' ') : '', invested,
    // Owner, #673: consumables and torches share a row with a quantity, everything else has a row each.
    stack: isStackable(entry),
    // A named magic weapon or armor, not a plain one with runes.
    specific: isSpecific(entry),
  }
  if (id === 'equipment:runestone') info.kind = 'runestone'
  if (type === 'weapon' && !/^worn/.test(s.usage?.value)) {
    const { die, dice, damageType } = s.damage
    const faces = Number((die || '').slice(1)) || null
    info.weapon = {
      type: TYPE[damageType] || damageType, melee: !s.range, traits: [...traits, ...(s.range ? [`range ${s.range} ft`] : []), ...(Number(s.reload?.value) ? [`reload ${s.reload.value}`] : [])],
      text: dice ? damageText({ number: faces ? dice : 0, faces, bonus: faces ? 0 : dice, type: damageType }) : '', hands: /two-hands|one-plus/.test(s.usage?.value) ? 2 : 1,
    }
  }
  if (type === 'armor' && !/barding/.test(s.category)) info.armor = { ac: s.acBonus || 0, dexCap: s.dexCap, cat: s.category }
  if (type === 'shield') info.shield = { ac: s.acBonus, hardness: s.hardness, hp: s.hp.max, bt: Math.floor(s.hp.max / 2), buckler: s.baseItem === 'buckler' }
  // A container the data gives no capacity holds any amount, and its row shows no maximum (#907, Chair Storage).
  if (type === 'backpack') {
    const extradimensional = traits.includes('extradimensional')
    const cap = s.bulk.capacity || null
    if (cap || s.bulk.ignored) info.container = { cap, wornIgnores: extradimensional ? 0 : s.bulk.ignored, extradimensional }
  }
  return info
}
