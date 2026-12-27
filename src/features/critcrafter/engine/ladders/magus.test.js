// The magus, Impossible Magic pg. 9-14: advancement table, initial proficiencies and class features. The hybrid study chosen
// is Laughing Shadow; its conflux spell is Dimensional Assault and its studious spells Blur, Ghostly Weapon and Translocate.
import { ladder } from './ladder.js'

ladder({
  class: 'Magus', source: 'Impossible Magic pg. 9', key: 'str', hp: 8,
  skills: { fixed: ['arcana'], additional: 2 },
  choices: { 'granted:class:hybrid-study': 'Laughing Shadow' },
  ranks: {
    perception: { 1: 'trained', 9: 'expert' },
    fortitude: { 1: 'expert', 15: 'master' }, reflex: { 1: 'trained', 5: 'expert' }, will: { 1: 'expert', 9: 'master' },
    classDc: { 1: 'trained' },
    unarmored: { 1: 'trained', 11: 'expert', 17: 'master' }, light: { 1: 'trained', 11: 'expert', 17: 'master' }, medium: { 1: 'trained', 11: 'expert', 17: 'master' },
    unarmed: { 1: 'trained', 5: 'expert', 13: 'master' }, simple: { 1: 'trained', 5: 'expert', 13: 'master' }, martial: { 1: 'trained', 5: 'expert', 13: 'master' },
    spellcasting: { 1: 'trained', 9: 'expert', 17: 'master' },
  },
  features: {
    1: ['Arcane Cascade', 'Conflux Spells', 'Hybrid Study', 'Magus Spellcasting', 'Spellstrike'],
    5: ['Reflex Expertise', 'Weapon Expertise'],
    7: ['Studious Spells', 'Weapon Specialization'],
    9: ['Expert Spellcaster', 'Perception Expertise', 'Twofold Will'],
    11: ['Medium Armor Expertise'],
    13: ['Weapon Mastery'],
    15: ['Greater Weapon Specialization', 'Spell-Tempered Body'],
    17: ['Medium Armor Mastery', 'Master Spellcaster'],
    19: ['Double Spellstrike'],
  },
  classFeats: [2, 4, 6, 8, 10, 12, 14, 16, 18, 20],
})
