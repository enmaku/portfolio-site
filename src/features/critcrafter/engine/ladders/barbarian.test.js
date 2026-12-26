import { ladder } from './ladder.js'

ladder({
  class: 'Barbarian',
  source: 'Player Core 2 pg. 70, Barbarian: Initial Proficiencies, Class Features',
  key: 'str',
  hp: 12,
  skills: { fixed: ['athletics'], additional: 3 },
  ranks: {
    perception: { 1: 'expert', 17: 'master' }, // Perception Mastery
    fortitude: { 1: 'expert', 7: 'master', 13: 'legendary' }, // Juggernaut, Greater Juggernaut
    reflex: { 1: 'trained', 9: 'expert' }, // Reflex Expertise
    will: { 1: 'expert', 15: 'master' }, // Indomitable Will
    classDc: { 1: 'trained', 11: 'expert', 19: 'master' }, // Mighty Rage, Devastator
    // Medium Armor Expertise, Armor Mastery
    unarmored: { 1: 'trained', 13: 'expert', 19: 'master' }, light: { 1: 'trained', 13: 'expert', 19: 'master' },
    medium: { 1: 'trained', 13: 'expert', 19: 'master' },
    // Brutality, Weapon Mastery
    unarmed: { 1: 'trained', 5: 'expert', 13: 'master' }, simple: { 1: 'trained', 5: 'expert', 13: 'master' },
    martial: { 1: 'trained', 5: 'expert', 13: 'master' },
  },
  numbers: { speed: { 1: 25, 5: 30, 10: 30, 15: 30, 20: 30 } }, // Furious Footfalls at 3
  features: {
    1: ['Instinct', 'Quick-Tempered', 'Rage'],
    3: ['Furious Footfalls'],
    5: ['Brutality'],
    7: ['Juggernaut', 'Weapon Specialization'],
    9: ['Raging Resistance', 'Reflex Expertise'],
    11: ['Mighty Rage'],
    13: ['Greater Juggernaut', 'Medium Armor Expertise', 'Weapon Mastery'],
    15: ['Greater Weapon Specialization (Barbarian)', 'Indomitable Will'],
    17: ['Perception Mastery', 'Revitalizing Rage'],
    19: ['Armor Mastery', 'Devastator'],
  },
  classFeats: [1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20],
})
