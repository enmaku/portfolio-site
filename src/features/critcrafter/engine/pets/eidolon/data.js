// What the eidolon rules give that no bundle entry holds as data. Citations are to Pathfinder Impossible Magic (ORC).

/** Starting unarmed attacks, p. 70: one primary of these, and the one secondary. */
export const PRIMARY = {
  'eidolonAttack:d8-disarm': { faces: 8, traits: ['disarm'] },
  'eidolonAttack:d8-nonlethal': { faces: 8, traits: ['nonlethal'] },
  'eidolonAttack:d8-shove': { faces: 8, traits: ['shove'] },
  'eidolonAttack:d8-trip': { faces: 8, traits: ['trip'] },
  'eidolonAttack:d6-fatal-d10': { faces: 6, traits: ['fatal d10'] },
  'eidolonAttack:d6-forceful-sweep': { faces: 6, traits: ['forceful', 'sweep'] },
  'eidolonAttack:d6-deadly-d8-finesse': { faces: 6, traits: ['deadly d8', 'finesse'] },
}
export const SECONDARY = { id: 'eidolonAttack:secondary', faces: 6, traits: ['agile', 'finesse'] }
/** Ranged Combatant (class feat 2). */
export const RANGED = { id: 'eidolonAttack:ranged-combatant', faces: 4, traits: ['magical', 'propulsive', 'range increment 30 feet'] }

export const PHYSICAL = ['bludgeoning', 'piercing', 'slashing']
export const ENERGY_HEART = ['acid', 'cold', 'electricity', 'fire']
export const RANGED_TYPES = ['acid', 'bludgeoning', 'cold', 'electricity', 'fire', 'piercing', 'slashing', 'spirit', 'vitality', 'void']

export const BOOST_LEVELS = [5, 10, 15, 20]

/**
 * The Summoner's eidolon's proficiency ranks (1 trained, 2 expert, 3 master): where each starts (p. 69), and the class feature
 * that raises it, which the class gives at the level in its text (pp. 64-66).
 */
export const RANKS = {
  fortitude: [2, [3, 'classFeature:twin-juggernauts']],
  reflex: [1, [2, 'classFeature:shared-reflexes']],
  will: [2, [3, 'classFeature:shared-resolve']],
  perception: [1, [2, 'classFeature:shared-vigilance']],
  unarmed: [1, [2, 'classFeature:eidolon-unarmed-expertise'], [3, 'classFeature:eidolon-unarmed-mastery']],
  unarmored: [1, [2, 'classFeature:eidolon-defensive-expertise'], [3, 'classFeature:eidolon-defensive-mastery']],
}

/** Extra damage by proficiency rank: Eidolon Weapon Specialization (class, 7th) and its greater form (15th). */
export const SPECIALIZATION = { 2: 2, 3: 3, 4: 4 }
export const GREATER_SPECIALIZATION = { 2: 4, 3: 6, 4: 8 }
