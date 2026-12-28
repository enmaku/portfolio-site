// The sorcerer, Player Core 2 pg. 144-147: advancement table, initial proficiencies and class features.
import { ladder } from './ladder.js'

ladder({
  class: 'Sorcerer', source: 'Player Core 2 pg. 144', key: 'cha', hp: 6,
  choices: { 'granted:class:bloodline': 'classFeature:bloodline-imperial' },
  skills: { fixed: ['arcana', 'society'], additional: 2 },
  ranks: {
    perception: { 1: 'trained', 11: 'expert' },
    fortitude: { 1: 'trained', 5: 'expert' }, reflex: { 1: 'trained', 9: 'expert' }, will: { 1: 'expert', 17: 'master' },
    classDc: { 1: 'trained' },
    unarmored: { 1: 'trained', 13: 'expert' },
    unarmed: { 1: 'trained', 11: 'expert' }, simple: { 1: 'trained', 11: 'expert' },
    spellcasting: { 1: 'trained', 7: 'expert', 15: 'master', 19: 'legendary' },
  },
  // Charisma 4, 4, 5, 5, 6 and the proficiency of the spellcasting ranks above.
  numbers: { 'spell-dc:class:sorcerer': { 1: 17, 5: 21, 10: 29, 15: 36, 20: 44 } },
  features: {
    1: ['Bloodline', 'Bloodline Spells', 'Sorcerer Spellcasting', 'Sorcerous Potency', 'Spell Repertoire'], 3: ['Signature Spells'],
    5: ['Magical Fortitude'], 7: ['Expert Spellcaster'], 9: ['Reflex Expertise'], 11: ['Perception Expertise', 'Weapon Expertise'],
    13: ['Defensive Robes', 'Weapon Specialization'], 15: ['Master Spellcaster'], 17: ['Majestic Will'], 19: ['Bloodline Paragon', 'Legendary Spellcaster'],
  },
  classFeats: [2, 4, 6, 8, 10, 12, 14, 16, 18, 20],
})
