// The oracle, Player Core 2 pg. 128-133: advancement table, initial proficiencies and class features.
import { ladder } from './ladder.js'

ladder({
  class: 'Oracle', source: 'Player Core 2 pg. 128', key: 'cha', hp: 8,
  skills: { fixed: ['religion'], additional: 3 },
  choices: { 'granted:class:mystery': 'Cosmos' },
  ranks: {
    perception: { 1: 'trained', 11: 'expert' },
    fortitude: { 1: 'trained', 9: 'expert' }, reflex: { 1: 'trained', 13: 'expert' }, will: { 1: 'expert', 7: 'master', 17: 'legendary' },
    classDc: { 1: 'trained' },
    unarmored: { 1: 'trained', 13: 'expert' }, light: { 1: 'trained', 13: 'expert' },
    unarmed: { 1: 'trained', 11: 'expert' }, simple: { 1: 'trained', 11: 'expert' },
    spellcasting: { 1: 'trained', 7: 'expert', 15: 'master', 19: 'legendary' },
  },
  features: {
    1: ['Mystery', 'Oracle Spellcasting', 'Oracular Curse', 'Revelation Spells', 'Spell Repertoire'], 3: ['Signature Spells'],
    7: ['Expert Spellcaster', 'Mysterious Resolve'], 9: ['Magical Fortitude'],
    11: ['Divine Access', 'Major Curse', 'Oracular Senses', 'Weapon Expertise'],
    13: ['Light Armor Expertise', 'Premonition Reflexes', 'Weapon Specialization'], 15: ['Master Spellcaster'],
    17: ['Extreme Curse', 'Greater Mysterious Resolve'], 19: ['Legendary Spellcaster', 'Oracular Clarity'],
  },
  classFeats: [2, 4, 6, 8, 10, 12, 14, 16, 18, 20],
})
