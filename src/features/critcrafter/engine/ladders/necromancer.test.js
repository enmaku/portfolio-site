// The necromancer, Impossible Magic pg. 27-34: advancement table, initial proficiencies and class features.
import { ladder } from './ladder.js'

ladder({
  class: 'Necromancer', source: 'Impossible Magic pg. 27', key: 'int', hp: 8,
  skills: { fixed: ['occultism'], additional: 2 },
  ranks: {
    perception: { 1: 'trained', 7: 'expert' },
    fortitude: { 1: 'expert', 11: 'master', 17: 'legendary' }, reflex: { 1: 'trained', 5: 'expert' }, will: { 1: 'trained', 3: 'expert' },
    classDc: { 1: 'trained' },
    unarmored: { 1: 'trained', 13: 'expert' }, light: { 1: 'trained', 13: 'expert' },
    unarmed: { 1: 'trained', 11: 'expert' }, simple: { 1: 'trained', 11: 'expert' },
    spellcasting: { 1: 'trained', 7: 'expert', 15: 'master', 19: 'legendary' },
  },
  features: {
    1: ['Necromancer Spellcasting', 'Grave Spells', 'Fatal Method', 'Grim Fascination', 'Mastery of Life and Death', 'Undead Lore'],
    3: ['Inevitable Return', 'Mental Wards'], 5: ['Reflex Expertise'], 7: ['Expert Necromancy', 'Perception Expertise'],
    11: ['Unnatural Fortitude', 'Weapon Expertise'], 13: ['Light Armor Expertise', 'Weapon Specialization'],
    15: ['Master Necromancy'], 17: ['Undying Resilience'], 19: ['Epitaph', 'Legendary Necromancy'],
  },
  classFeats: [2, 4, 6, 8, 10, 12, 14, 16, 18, 20],
})
