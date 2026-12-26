// The wizard, Player Core pg. 192-200: advancement table, initial proficiencies and class features.
import { ladder } from './ladder.js'

ladder({
  class: 'Wizard', source: 'Player Core pg. 192', key: 'int', hp: 6,
  skills: { fixed: ['arcana'], additional: 2 },
  ranks: {
    perception: { 1: 'trained', 11: 'expert' },
    fortitude: { 1: 'trained', 9: 'expert' }, reflex: { 1: 'trained', 5: 'expert' }, will: { 1: 'expert', 17: 'master' },
    classDc: { 1: 'trained' },
    unarmored: { 1: 'trained', 13: 'expert' },
    unarmed: { 1: 'trained', 11: 'expert' }, simple: { 1: 'trained', 11: 'expert' },
    spellcasting: { 1: 'trained', 7: 'expert', 15: 'master', 19: 'legendary' },
  },
  features: {
    1: ['Arcane Bond', 'Arcane School', 'Arcane Thesis', 'Wizard Spellcasting'], 5: ['Reflex Expertise'], 7: ['Expert Spellcaster'],
    9: ['Magical Fortitude'], 11: ['Perception Expertise', 'Weapon Expertise'], 13: ['Defensive Robes', 'Weapon Specialization'],
    15: ['Master Spellcaster'], 17: ['Prodigious Will'], 19: ['Archwizard\'s Spellcraft', 'Legendary Spellcaster'],
  },
  classFeats: [2, 4, 6, 8, 10, 12, 14, 16, 18, 20],
})
