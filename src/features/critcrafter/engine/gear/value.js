// What an item costs and is worth (GM Core pp. 222-240). Amounts are in copper pieces.
import { MATERIALS } from './materials.js'
import { isSpecific, kindOf } from './items.js'

const COPPER = { pp: 1000, gp: 100, sp: 10, cp: 1 }

/** The listed Price of `qty`; what is priced by the batch (10 arrows) is rounded up once, for them all. */
export function costOf(entry, qty = 1) {
  const { value = {}, per = 1 } = entry?.system.price || {}
  return Math.ceil((Object.entries(value).reduce((t, [coin, n]) => t + n * COPPER[coin], 0) * qty) / per)
}

function materialOf(entry, material) {
  const kind = kindOf(entry)
  if (!material?.grade || isSpecific(entry) || !['weapon', 'armor', 'shield'].includes(kind)) return null
  const { baseItem, bulk } = entry.system
  const table = kind !== 'shield' ? kind : baseItem === 'buckler' ? 'buckler' : baseItem === 'tower-shield' ? 'towerShield' : 'shield'
  const slug = material.material?.id?.split(':').pop()
  const found = MATERIALS[table][slug]?.[material.grade]
  if (!found) return null
  const [price, level] = found
  // Light and negligible count as 1 Bulk; armor's is what it weighs carried.
  const stowed = kind === 'armor' ? (bulk.value < 1 ? 1 : bulk.value + 1) : bulk.value
  const gp = kind === 'shield' ? price : price + (Math.max(1, Math.floor(stowed || 0)) * price) / 10
  const words = slug.replace(/-/g, ' ')
  return { label: `${words[0].toUpperCase()}${words.slice(1)}, ${material.grade}-grade`, cp: Math.round(gp * 100), lvl: level }
}

/**
 * One item's value and level. A weapon or armor is worth the higher of its base Price and its material's Price plus its runes; a shield
 * the higher of its own and its material's, plus the reinforcing rune; a specific item its listed Price; a runestone adds the rune in it.
 * @param {object} [options]
 * @param {object} [options.material] the item's `material`: { material: { id }, grade }
 * @param {{ label: string, cp: number, lvl: number }[]} [options.runes] what counts: every rune on it that isn't set aside
 * @returns {{ cp: number, level: number, lines: { label: string, cp: number, lvl: number }[] }} the lines add up to `cp`
 */
export function itemValue(entry, { material = null, runes = [] } = {}) {
  const base = { label: entry?.name || '', cp: costOf(entry), lvl: entry?.system.level?.value || 0 }
  const made = materialOf(entry, material)
  const kind = kindOf(entry)
  const total = (lines) => lines.reduce((t, l) => t + l.cp, 0)
  let lines
  if (kind === 'shield') lines = [made && made.cp > base.cp ? made : base, ...runes]
  else if ((kind === 'weapon' || kind === 'armor') && !isSpecific(entry)) {
    const built = [...(made ? [made] : []), ...runes]
    lines = total(built) > base.cp ? built : [base]
  } else lines = [base, ...runes]
  return { cp: total(lines), level: Math.max(base.lvl, made?.lvl || 0, ...runes.map((r) => r.lvl)), lines }
}

/** What `qty` of an item sells for: half its value (GM Core p. 222; Player Core p. 441). */
export function salePrice(entry, { qty = 1, material = null, runes = [], granted = false } = {}) {
  const plain = !material && !runes.length
  const worth = plain ? costOf(entry, qty) : itemValue(entry, { material, runes }).cp * qty
  // An item that was given (the innovation weapon) was never bought: only what was put into it sells.
  const given = granted && worth <= costOf(entry, qty) ? costOf(entry) : 0
  return Math.floor(Math.max(0, worth - given) / 2)
}
