// Temporary HP an item gives by itself: its `TempHP` rule, while its rules are in effect (the Belt of Long Life). Temporary HP don't add up
// (Player Core, "Temporary Hit Points"), so the largest counts.
import { isEquipmentInUse } from './inUse.js'
import { shownName } from './inventory.js'

/** { amount, name } of the most an item of this gear gives, or null. */
export function itemTempHp(gear) {
  const given = gear.filter(isEquipmentInUse).flatMap((g) => g.entry.system.rules
    .filter((r) => r.key === 'TempHP' && typeof r.value === 'number' && !r.predicate)
    .map((r) => ({ amount: r.value, name: shownName(g) })))
  return given.sort((a, b) => b.amount - a.amount)[0] || null
}
