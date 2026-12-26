// An inventor's weapon or armor innovation (Guns & Gears (Remastered) pg. 17). The innovation itself is an entry; the thing it is, is
// an item of that kind in the inventory, the one in use first. Modifications, Offensive Boost and the runes all follow that item.
import { hasTrait, isThrown } from './items.js'

const INNOVATIONS = { 'classFeature:weapon-innovation': 'weaponInnovation', 'classFeature:armor-innovation': 'armorInnovation' }

/** @returns {{ flag: string, uid: string } | null} the gear item the innovation is, among the entries given. */
export function innovationItem(entries, gear) {
  const inst = entries.find((e) => INNOVATIONS[e.entry.id])
  if (!inst) return null
  const flag = INNOVATIONS[inst.entry.id]
  const id = inst.selections?.[flag] ?? inst.selected?.[flag]
  const mine = gear.filter((g) => g.id === id)
  const found = mine.find((g) => g.held > 0 || g.worn) || mine[0]
  return found ? { flag, uid: found.uid } : null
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
