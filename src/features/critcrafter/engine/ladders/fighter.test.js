import { ladder } from './ladder.js'

ladder({
  class: 'Fighter',
  source: 'Player Core pg. 136, Fighter: Initial Proficiencies, Class Features',
  key: 'str',
  hp: 10,
  skills: { additional: 3 }, // and Acrobatics or Athletics, a choice of its own
  ranks: {
    perception: { 1: 'expert', 7: 'master' }, // Battlefield Surveyor
    fortitude: { 1: 'expert', 9: 'master' }, // Battle Hardened
    reflex: { 1: 'expert', 15: 'master' }, // Tempered Reflexes
    will: { 1: 'trained', 3: 'expert' }, // Bravery
    classDc: { 1: 'trained', 11: 'expert', 19: 'master' }, // Fighter Expertise, Versatile Legend
    // Armor Expertise, Armor Mastery
    unarmored: { 1: 'trained', 11: 'expert', 17: 'master' }, light: { 1: 'trained', 11: 'expert', 17: 'master' },
    medium: { 1: 'trained', 11: 'expert', 17: 'master' }, heavy: { 1: 'trained', 11: 'expert', 17: 'master' },
    // Weapon Legend, Versatile Legend
    unarmed: { 1: 'expert', 13: 'master', 19: 'legendary' }, simple: { 1: 'expert', 13: 'master', 19: 'legendary' },
    martial: { 1: 'expert', 13: 'master', 19: 'legendary' }, advanced: { 1: 'trained', 13: 'expert', 19: 'master' },
  },
  // Fighter Weapon Mastery and Weapon Legend with swords; the longbow is what every other group gets.
  gear: {
    'equipment:longsword': { 1: 'expert', 5: 'master', 13: 'legendary' },
    'equipment:longbow': { 1: 'expert', 13: 'master', 19: 'legendary' },
  },
  numbers: { initiative: { 1: 7, 5: 12, 10: 22, 15: 27, 20: 33 } }, // Perception, +2 from Battlefield Surveyor at 7
  features: {
    1: ['Reactive Strike', 'Shield Block'],
    3: ['Bravery'],
    5: ['Fighter Weapon Mastery'],
    7: ['Battlefield Surveyor', 'Weapon Specialization'],
    9: ['Battle Hardened', 'Combat Flexibility'],
    11: ['Armor Expertise', 'Fighter Expertise'],
    13: ['Weapon Legend'],
    15: ['Greater Weapon Specialization', 'Improved Flexibility', 'Tempered Reflexes'],
    17: ['Armor Mastery'],
    19: ['Versatile Legend'],
  },
  classFeats: [1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20],
  choices: { 'class:fighter-weapon-mastery#fighterWeaponMastery': 'Sword', 'class:weapon-legend#weaponLegend': 'Sword' },
})
