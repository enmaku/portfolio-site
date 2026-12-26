// The bard, Player Core pg. 94-101: advancement table, initial proficiencies and class features.
import { ladder } from './ladder.js'

ladder({
  class: 'Bard', source: 'Player Core pg. 95', key: 'cha', hp: 8,
  skills: { fixed: ['occultism', 'performance'], additional: 4 },
  ranks: {
    perception: { 1: 'expert', 11: 'master' },
    fortitude: { 1: 'trained', 9: 'expert' }, reflex: { 1: 'trained', 3: 'expert' }, will: { 1: 'expert', 9: 'master', 17: 'legendary' },
    classDc: { 1: 'trained' },
    unarmored: { 1: 'trained', 13: 'expert' }, light: { 1: 'trained', 13: 'expert' },
    unarmed: { 1: 'trained', 11: 'expert' }, simple: { 1: 'trained', 11: 'expert' }, martial: { 1: 'trained', 11: 'expert' },
    spellcasting: { 1: 'trained', 7: 'expert', 15: 'master', 19: 'legendary' },
  },
  features: {
    1: ['Bard Spellcasting', 'Composition Spells', 'Muses', 'Spell Repertoire'], 3: ['Reflex Expertise', 'Signature Spells'], 7: ['Expert Spellcaster'],
    9: ['Fortitude Expertise', 'Performer\'s Heart'], 11: ['Bard Weapon Expertise', 'Perception Mastery'], 13: ['Light Armor Expertise', 'Weapon Specialization'],
    15: ['Master Spellcaster'], 17: ['Greater Performer\'s Heart'], 19: ['Legendary Spellcaster', 'Magnum Opus'],
  },
  classFeats: [2, 4, 6, 8, 10, 12, 14, 16, 18, 20],
})
