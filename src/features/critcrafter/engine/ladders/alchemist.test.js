import { ladder } from './ladder.js'

const weapons = { 1: 'trained', 7: 'expert', 15: 'master' }
ladder({
  class: 'Alchemist',
  source: 'Player Core 2 pg. 58, Alchemist: Initial Proficiencies, Class Features',
  key: 'int',
  hp: 8,
  choices: { 'granted:class:research-field': 'Bomber' },
  skills: { fixed: ['crafting'], additional: 3 },
  ranks: {
    perception: { 1: 'trained', 9: 'expert' }, // Perception Expertise
    fortitude: { 1: 'expert', 11: 'master' }, // Chemical Hardiness
    reflex: { 1: 'expert', 15: 'master' }, // Explosion Dodger
    will: { 1: 'trained', 7: 'expert' }, // Will Expertise
    classDc: { 1: 'trained', 9: 'expert', 17: 'master' }, // Alchemical Expertise, Alchemical Mastery
    unarmored: { 1: 'trained', 13: 'expert', 19: 'master' }, light: { 1: 'trained', 13: 'expert', 19: 'master' },
    medium: { 1: 'trained', 13: 'expert', 19: 'master' }, // Medium Armor Expertise and Mastery
    unarmed: weapons, simple: weapons, // Alchemical Weapon Expertise and Mastery
  },
  gear: { 'equipment:alchemists-fire-lesser': weapons },
  features: {
    1: ['Alchemy', 'Research Field'],
    5: ['Field Discovery', 'Powerful Alchemy'],
    7: ['Alchemical Weapon Expertise', 'Will Expertise'],
    9: ['Alchemical Expertise', 'Double Brew', 'Perception Expertise'],
    11: ['Advanced Vials', 'Chemical Hardiness'],
    13: ['Greater Field Discovery', 'Medium Armor Expertise', 'Weapon Specialization'],
    15: ['Alchemical Weapon Mastery', 'Explosion Dodger'],
    17: ['Abundant Vials', 'Alchemical Mastery'],
    19: ['Medium Armor Mastery'],
  },
  classFeats: [1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20],
})
