// The variant rules an export gives away. Pathbuilder's switch never reaches the file (#674): automatic bonus progression is
// visible in the bonus types it writes into `mods`, and Proficiency without Level in the armor class totals it precomputes.

/**
 * Automatic bonus progression, from `mods`: the rule's bonuses are "Potency Bonus" lines where a character without it has an
 * "Item Bonus" from a rune. Any stat can carry one: below level 7 only the attack's line ("Kineticist Impulse Attack") is
 * there, the saves and Perception starting at 7 (#995). Turned off, Pathbuilder leaves the last "Potency Bonus" beside the
 * "Item Bonus" that replaced it (#678, a known fault), so a stat with both says nothing either way.
 */
export function hasAbp(build) {
  const mods = build.mods || {}
  return Object.values(mods).some((lines) => lines && 'Potency Bonus' in lines && !('Item Bonus' in lines))
}

/**
 * Proficiency without Level, from the totals Pathbuilder precomputes: without the level, a proficiency's bonus is its rank
 * alone (+2 trained … +8 legendary); with it, the level is added too. `acTotal.acProfBonus` is the one such total every export
 * has, so it is read against the armor the character wears. Untrained alone gives 0 either way and tells nothing.
 */
export function hasPwl(build) {
  const total = build.acTotal?.acProfBonus
  if (!Number.isInteger(total)) return false
  const level = Number(build.level) || 1
  const worn = (build.armor || []).find((a) => a && a.worn && a.prof !== 'shield')
  const rank = Number((build.proficiencies || {})[worn?.prof || 'unarmored']) || 0
  return !!rank && total === rank && total !== rank + level
}

/** The variants an export never states outright, only gives away: what the import's report calls guessed (#932). */
export const GUESSABLE_VARIANTS = ['abp', 'proficiencyWithoutLevel']

/**
 * The variants the export shows: `{ abp, proficiencyWithoutLevel, untrainedPenalty }`, only those that are on. Pathbuilder
 * without the level gives untrained +0 and has no -2, so an export without the level says +0 too.
 */
export function readVariants(build) {
  return {
    ...(hasAbp(build) ? { abp: true } : {}),
    ...(hasPwl(build) ? { proficiencyWithoutLevel: true, untrainedPenalty: 0 } : {}),
  }
}
