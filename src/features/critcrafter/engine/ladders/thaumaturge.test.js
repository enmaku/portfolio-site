import { ladder } from './ladder.js'

ladder({
  class: 'Thaumaturge',
  source: 'Dark Archive (Remastered), Thaumaturge: Initial Proficiencies, Class Features',
  key: 'cha',
  hp: 8,
  choices: { 'granted:class:first-implement-and-esoterica': 'Amulet' },
  skills: { fixed: ['arcana', 'nature', 'occultism', 'religion'], additional: 3 },
  ranks: {
    perception: { 1: 'expert', 9: 'master' }, // Perception Mastery
    fortitude: { 1: 'expert', 15: 'master' }, // Earned Resilience
    reflex: { 1: 'trained', 3: 'expert' }, // Reflex Expertise
    will: { 1: 'expert', 7: 'master', 13: 'legendary' }, // Disciplined Mind, Perfected Mind
    classDc: { 1: 'trained', 9: 'expert', 17: 'master' }, // Thaumaturgic Expertise and Mastery
    unarmored: { 1: 'trained', 11: 'expert', 19: 'master' }, light: { 1: 'trained', 11: 'expert', 19: 'master' }, medium: { 1: 'trained', 11: 'expert', 19: 'master' }, // Medium Armor Expertise, Mastery
    unarmed: { 1: 'trained', 5: 'expert', 13: 'master' }, simple: { 1: 'trained', 5: 'expert', 13: 'master' }, martial: { 1: 'trained', 5: 'expert', 13: 'master' }, // Weapon Expertise, Mastery
  },
  features: {
    1: ['Esoteric Lore', 'Exploit Vulnerability', 'First Implement and Esoterica', "Implement's Empowerment"],
    3: ['Reflex Expertise'],
    5: ['Second Implement', 'Weapon Expertise'],
    7: ['Disciplined Mind', 'Implement Adept', 'Weapon Specialization'],
    9: ['Intensify Vulnerability', 'Perception Mastery', 'Thaumaturgic Expertise'],
    11: ['Medium Armor Expertise', 'Second Adept'],
    13: ['Perfected Mind', 'Weapon Mastery'],
    15: ['Earned Resilience', 'Greater Weapon Specialization', 'Third Implement'],
    17: ['Implement Paragon', 'Thaumaturgic Mastery'],
    19: ['Medium Armor Mastery', 'Unlimited Esoterica'],
  },
  classFeats: [1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20],
})
