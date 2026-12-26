import { ladder, LEVELS } from './ladder.js'

ladder({
  class: 'Runesmith',
  source: 'Impossible Magic p. 43, Runesmith: Initial Proficiencies, Class Features',
  key: 'int',
  hp: 8,
  skills: { fixed: ['crafting'], additional: 2 },
  choices: { 'class#runesmithSkill': 'arcana' },
  ranks: {
    perception: { 1: 'trained', 13: 'expert' }, // Perception Expertise
    fortitude: { 1: 'expert', 11: 'master' }, // Forged Endurance
    reflex: { 1: 'trained', 7: 'expert' }, // Reflex Expertise
    will: { 1: 'expert' },
    classDc: { 1: 'trained', 7: 'expert', 15: 'master', 19: 'legendary' }, // Expert, Masterful, Legendary Runes
    unarmored: { 1: 'trained', 13: 'expert', 19: 'master' }, light: { 1: 'trained', 13: 'expert', 19: 'master' }, // Medium Armor Expertise, Mastery
    medium: { 1: 'trained', 13: 'expert', 19: 'master' },
    unarmed: { 1: 'trained', 5: 'expert', 13: 'master' }, simple: { 1: 'trained', 5: 'expert', 13: 'master' }, // Weapon Expertise, Mastery
    martial: { 1: 'trained', 5: 'expert', 13: 'master' },
  },
  features: {
    1: ['Runes', 'Runic Repertoire', 'Shield Block'],
    2: ['Runic Crafter'],
    5: ['Weapon Expertise'],
    7: ['Expert Runes', 'Reflex Expertise', 'Runic Optimization'],
    9: ['Assured Runic Crafter'],
    11: ['Forged Endurance'],
    13: ['Medium Armor Expertise', 'Perception Expertise', 'Weapon Mastery'],
    15: ['Greater Runic Optimization', 'Masterful Runes'],
    19: ['Legendary Runes', 'Medium Armor Mastery'],
  },
  classFeats: [1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20],
  skillFeats: LEVELS.filter((l) => l % 2 === 0),
  skillIncreases: LEVELS.filter((l) => l % 2 === 1 && l > 1),
})
