// What predicates ask about the equipment in use ("self:armored", "armor:category:heavy"). Only the numbers ask it: what a character
// is offered on its plan doesn't depend on what it wears.
import { equippedShield, handsInUse, wornArmor, MAX_HANDS } from './inventory.js'

/** `known`: the prefixes that are false when not set (see rules/predicate.js). */
export function gearOptions(gear) {
  const set = []
  const suit = wornArmor(gear)
  const armor = suit?.entry
  if (armor) {
    // "armor:id:…", how an inventor's modifications name the suit that is their innovation.
    if (suit.uid) set.push(`armor:id:${suit.uid}`)
    const { category, group, baseItem, traits } = armor.system
    // Clothing worn as armor leaves the character unarmored (Player Core, "Explorer's Clothing").
    if (category !== 'unarmored') set.push('self:armored')
    set.push(`armor:category:${category}`, ...(group ? [`armor:group:${group}`] : []), ...(baseItem ? [`armor:base:${baseItem}`] : []), ...(traits?.value || []).map((t) => `armor:trait:${t}`))
  }
  const shield = equippedShield(gear)
  if (shield) set.push('self:shield:equipped', ...(shield.raised ? ['self:shield:raised'] : []), ...(shield.buckler ? ['self:shield:buckler'] : []))
  return { set, numbers: { 'hands-free': Math.max(0, MAX_HANDS - handsInUse(gear)) }, known: ['self:armored', 'armor:', 'self:shield:equipped', 'self:shield:raised', 'self:shield:buckler'] }
}
