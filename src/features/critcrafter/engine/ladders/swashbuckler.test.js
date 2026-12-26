import { ladder } from './ladder.js'

ladder({
  class: 'Swashbuckler',
  source: 'Player Core 2 pg. 158, Swashbuckler: Initial Proficiencies, Class Features',
  key: 'dex',
  hp: 10,
  choices: { 'granted:class:swashbucklers-style': 'Braggart' },
  skills: { fixed: ['acrobatics', 'intimidation'], additional: 4 },
  ranks: {
    perception: { 1: 'expert', 11: 'master' }, // Perception Mastery
    fortitude: { 1: 'trained', 3: 'expert' }, // Fortitude Expertise
    reflex: { 1: 'expert', 7: 'master', 13: 'legendary' }, // Confident and Assured Evasion
    will: { 1: 'expert', 17: 'master' }, // Reinforced Ego
    classDc: { 1: 'trained', 9: 'expert', 19: 'master' }, // Swashbuckler Expertise, Eternal Confidence
    unarmored: { 1: 'trained', 13: 'expert', 19: 'master' }, light: { 1: 'trained', 13: 'expert', 19: 'master' },
    unarmed: { 1: 'trained', 5: 'expert', 13: 'master' }, simple: { 1: 'trained', 5: 'expert', 13: 'master' },
    martial: { 1: 'trained', 5: 'expert', 13: 'master' },
  },
  features: {
    1: ['Confident Finisher', 'Panache', 'Precise Strike', 'Stylish Combatant', "Swashbuckler's Style"],
    3: ['Fortitude Expertise', 'Opportune Riposte', 'Stylish Tricks', 'Vivacious Speed'],
    5: ['Weapon Expertise'],
    7: ['Confident Evasion', 'Weapon Specialization'],
    9: ['Exemplary Finisher', 'Swashbuckler Expertise'],
    11: ['Continuous Flair', 'Perception Mastery'],
    13: ['Assured Evasion', 'Light Armor Expertise', 'Martial Weapon Mastery'],
    15: ['Greater Weapon Specialization', 'Keen Flair'],
    17: ['Reinforced Ego'],
    19: ['Eternal Confidence', 'Light Armor Mastery'],
  },
  classFeats: [1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20],
  skillFeats: [2, 3, 4, 6, 7, 8, 10, 12, 14, 15, 16, 18, 20], // Stylish Tricks adds one at 3, 7 and 15
  // Without panache: half of Vivacious Speed's bonus, rounded down to 5 feet (25 feet for a human).
  numbers: { speed: { 1: 25, 5: 30, 10: 30, 15: 35, 20: 40 } },
})
