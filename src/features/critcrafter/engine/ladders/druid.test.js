// The druid, Player Core pg. 122-135: advancement table, initial proficiencies and class features. The Leaf order
// (Diplomacy, Leshy Familiar, Cornucopia) answers the order; Voice of Nature takes Animal Empathy.
import { ladder } from './ladder.js'

ladder({
  class: 'Druid', source: 'Player Core pg. 122', key: 'wis', hp: 8,
  // Nature, and the order's skill besides these (Druidic Order).
  skills: { fixed: ['nature'], additional: 2 },
  choices: { 'granted:class:druidic-order': 'Leaf Order', 'granted:class:voice-of-nature': 'Animal Empathy' },
  ranks: {
    perception: { 1: 'trained', 3: 'expert' },
    fortitude: { 1: 'trained', 3: 'expert' }, reflex: { 1: 'trained', 5: 'expert' }, will: { 1: 'expert', 11: 'master' },
    classDc: { 1: 'trained' },
    unarmored: { 1: 'trained', 13: 'expert' }, light: { 1: 'trained', 13: 'expert' }, medium: { 1: 'trained', 13: 'expert' },
    unarmed: { 1: 'trained', 11: 'expert' }, simple: { 1: 'trained', 11: 'expert' },
    spellcasting: { 1: 'trained', 7: 'expert', 15: 'master', 19: 'legendary' },
  },
  features: {
    1: ['Anathema (Druid)', 'Druid Spellcasting', 'Druidic Order', 'Shield Block', 'Voice of Nature', 'Wildsong'],
    3: ['Fortitude Expertise', 'Perception Expertise'], 5: ['Reflex Expertise'], 7: ['Expert Spellcaster'],
    11: ['Weapon Expertise', 'Wild Willpower'], 13: ['Medium Armor Expertise', 'Weapon Specialization'],
    15: ['Master Spellcaster'], 19: ['Legendary Spellcaster', 'Primal Hierophant'],
  },
  classFeats: [2, 4, 6, 8, 10, 12, 14, 16, 18, 20],
})
