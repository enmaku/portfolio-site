// What the eidolon rules give that no bundle entry holds as data. Citations are to Pathfinder Impossible Magic (ORC).

/**
 * Starting unarmed attacks, p. 70: one primary of these, and the one secondary. The book names none of the seven primary
 * statistics—it gives "1d8 damage (choose one of disarm, nonlethal, shove, or trip)" and two more—and leaves the form
 * (claw, jaws, horn…) to the player, so each is labelled by the trait it takes and a sentence says what it does. The labels
 * and summaries are ours.
 */
export const PRIMARY = {
  'eidolonAttack:d8-disarm': { name: 'Disarm', faces: 8, traits: ['disarm'], text: 'Use it to Disarm with Athletics, even with no free hand.' },
  'eidolonAttack:d8-nonlethal': { name: 'Nonlethal', faces: 8, traits: ['nonlethal'], text: 'It can knock a foe unconscious instead of killing them; a lethal blow with it takes a –2 penalty to damage.' },
  'eidolonAttack:d8-shove': { name: 'Shove', faces: 8, traits: ['shove'], text: 'Use it to Shove with Athletics, even with no free hand.' },
  'eidolonAttack:d8-trip': { name: 'Trip', faces: 8, traits: ['trip'], text: 'Use it to Trip with Athletics, even with no free hand.' },
  'eidolonAttack:d6-fatal-d10': { name: 'Fatal d10', faces: 6, traits: ['fatal d10'], text: 'On a critical hit its damage die becomes d10, and it adds another d10.' },
  'eidolonAttack:d6-forceful-sweep': { name: 'Forceful sweep', faces: 6, traits: ['forceful', 'sweep'], text: 'A second attack in the turn adds damage equal to its damage dice, a third adds double that; +1 circumstance to the attack roll after attacking a different creature this turn.' },
  'eidolonAttack:d6-deadly-d8-finesse': { name: 'Deadly finesse', faces: 6, traits: ['deadly d8', 'finesse'], text: 'A critical hit adds another d8; you can use Dexterity instead of Strength on the attack roll.' },
}
export const SECONDARY = { id: 'eidolonAttack:secondary', faces: 6, traits: ['agile', 'finesse'] }
/** Ranged Combatant (class feat 2). */
export const RANGED = { faces: 4, traits: ['magical', 'propulsive', 'range increment 30 feet'] }

export const PHYSICAL = ['bludgeoning', 'piercing', 'slashing']
export const ENERGY_HEART = ['acid', 'cold', 'electricity', 'fire']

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
