// What worn armor and a shield in hand do to the numbers (Player Core, "Armor" and "Shields"), its runes included.
import { equippedShield, shownName, wornArmor } from './inventory.js'
import { hasTrait } from './items.js'
import { activeRunes } from './runes.js'

/** What Fortification adds to the armor's Bulk and to the Strength it asks (GM Core p. 228). */
export const heavier = (g) => Math.max(0, ...activeRunes(g.etched).map((r) => r.heavier || 0))

/** @returns {{ item, category, bonus, dexCap, strongEnough, checkPenalty, speedPenalty } | null} the penalties as the character feels them */
export function armorInUse(gear, attributes) {
  const item = gear.find((g) => g.natural) || wornArmor(gear)
  if (!item) return null
  const { category, acBonus, dexCap, strength, checkPenalty, speedPenalty } = item.entry.system
  // Enough Strength cancels the check penalty and takes 5 feet off the Speed penalty.
  const strongEnough = strength === null || strength === undefined || attributes.str.modifier >= strength + heavier(item)
  const runes = activeRunes(item.etched)
  const unhindered = runes.some((r) => r.noPenalties)
  const raised = ['light', 'medium'].includes(category) ? runes.find((r) => r.ac) : null
  return {
    item, name: shownName(item), category, bonus: acBonus || 0, dexCap: dexCap ?? null, strongEnough: unhindered || strongEnough, raised: raised && { from: raised.name, value: raised.ac }, potency: item.etched?.counts.potency || 0, resilient: item.etched?.counts.resilient || 0, runes,
    checkPenalty: unhindered ? 0 : checkPenalty || 0, speedPenalty: unhindered ? 0 : Math.min(0, (speedPenalty || 0) + (strongEnough ? 5 : 0)),
  }
}

/** The armor's check penalty to one skill: 0 or less. `flexible` spares Acrobatics and Athletics, `noisy` always hinders Stealth. */
export function checkPenaltyTo(armor, skill, attribute) {
  if (!armor || !['str', 'dex'].includes(attribute)) return 0
  const { entry } = armor.item
  if (skill === 'stealth' && hasTrait(entry, 'noisy')) return armor.checkPenalty
  if (armor.strongEnough || (['acrobatics', 'athletics'].includes(skill) && hasTrait(entry, 'flexible'))) return 0
  return armor.checkPenalty
}

/** { name, bonus, raised, speedPenalty } of the shield in use, or null. */
export function shieldInUse(gear) {
  const item = equippedShield(gear)
  return item && { item, name: shownName(item), bonus: item.entry.system.acBonus || 0, raised: item.raised, speedPenalty: item.entry.system.speedPenalty || 0 }
}
