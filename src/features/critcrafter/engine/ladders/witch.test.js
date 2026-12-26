// The witch, Player Core pg. 178-193: advancement table, initial proficiencies and class features. The patron (The Resentment)
// gives Occultism.
import { ladder } from './ladder.js'

ladder({
  class: 'Witch', source: 'Player Core pg. 178', key: 'int', hp: 6,
  skills: { fixed: ['occultism'], additional: 3 },
  choices: { 'granted:class:patron': 'The Resentment' },
  ranks: {
    perception: { 1: 'trained', 11: 'expert' },
    fortitude: { 1: 'trained', 5: 'expert' }, reflex: { 1: 'trained', 9: 'expert' }, will: { 1: 'expert', 17: 'master' },
    classDc: { 1: 'trained' },
    unarmored: { 1: 'trained', 13: 'expert' },
    unarmed: { 1: 'trained', 11: 'expert' }, simple: { 1: 'trained', 11: 'expert' },
    spellcasting: { 1: 'trained', 7: 'expert', 15: 'master', 19: 'legendary' },
  },
  features: {
    1: ['Familiar (Witch)', 'Hex Spells', 'Patron', 'Witch Spellcasting'], 5: ['Magical Fortitude'], 7: ['Expert Spellcaster'],
    9: ['Reflex Expertise'], 11: ['Perception Expertise', 'Weapon Expertise'], 13: ['Defensive Robes', 'Weapon Specialization'],
    15: ['Master Spellcaster'], 17: ['Will of the Pupil'], 19: ['Legendary Spellcaster', "Patron's Gift"],
  },
  classFeats: [2, 4, 6, 8, 10, 12, 14, 16, 18, 20],
})
