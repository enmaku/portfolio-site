// The animist, War of Immortals pg. 14-16: advancement table, initial proficiencies and class features. The practice taken
// (Liturgist) gives a feat, and the class's own training choice (Nature or Occultism) gives a skill.
import { ladder } from './ladder.js'

ladder({
  class: 'Animist', source: 'War of Immortals pg. 14', key: 'wis', hp: 8,
  skills: { fixed: ['religion'], additional: 2 },
  choices: { 'class#natureOrOccultism': 'Nature', 'granted:class:animistic-practice': 'Liturgist' },
  ranks: {
    perception: { 1: 'trained', 9: 'expert' },
    fortitude: { 1: 'trained', 3: 'expert' }, reflex: { 1: 'trained', 11: 'expert' }, will: { 1: 'expert', 13: 'master' },
    classDc: { 1: 'trained' },
    unarmored: { 1: 'trained', 11: 'expert' }, light: { 1: 'trained', 11: 'expert' }, medium: { 1: 'trained', 11: 'expert' },
    unarmed: { 1: 'trained', 11: 'expert' }, simple: { 1: 'trained', 11: 'expert' },
    spellcasting: { 1: 'trained', 7: 'expert', 15: 'master', 19: 'legendary' },
  },
  features: {
    1: ['Animist & Apparition Spellcasting', 'Animistic Practice', 'Apparition Attunement'],
    3: ['Fortitude Expertise'],
    7: ['Expert Spellcaster', 'Third Apparition'],
    9: ['Perception Expertise'],
    11: ['Expert Protections', 'Simple Weapon Expertise'],
    13: ['Master of Mind and Spirit', 'Weapon Specialization'],
    15: ['Fourth Apparition', 'Master Spellcaster'],
    19: ['Legendary Spellcaster', 'Supreme Incarnation'],
  },
  classFeats: [2, 4, 6, 8, 10, 12, 14, 16, 18, 20],
})
