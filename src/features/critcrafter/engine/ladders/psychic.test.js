// The psychic, Pathfinder Dark Archive (Remastered) pg. 9-25: advancement table, initial proficiencies and class features.
// Gathered Lore is the subconscious mind, which makes the key attribute Intelligence.
import { ladder } from './ladder.js'

ladder({
  class: 'Psychic', source: 'Pathfinder Dark Archive (Remastered) pg. 9', key: 'int', hp: 6,
  skills: { fixed: ['occultism'], additional: 3 },
  choices: { 'granted:class:subconscious-mind': 'Gathered Lore' },
  ranks: {
    perception: { 1: 'trained', 11: 'expert' },
    fortitude: { 1: 'trained', 9: 'expert' }, reflex: { 1: 'trained', 5: 'expert' }, will: { 1: 'expert', 11: 'master', 17: 'legendary' },
    classDc: { 1: 'trained' },
    unarmored: { 1: 'trained', 13: 'expert' },
    unarmed: { 1: 'trained', 11: 'expert' }, simple: { 1: 'trained', 11: 'expert' },
    spellcasting: { 1: 'trained', 7: 'expert', 15: 'master', 19: 'legendary' },
  },
  features: {
    1: ['Conscious Mind', 'Psi Cantrips and Amps', 'Psychic Spellcasting', 'Spell Repertoire', 'Subconscious Mind', 'Unleash Psyche'],
    3: ['Signature Spells'],
    5: ['Clarity of Focus', 'Precognitive Reflexes'],
    7: ['Expert Spellcaster'],
    9: ['Fortitude Expertise'],
    11: ['Extrasensory Perception', 'Walls of Will', 'Weapon Expertise'],
    13: ['Personal Barrier', 'Psychic Weapon Specialization'],
    15: ['Master Spellcaster'],
    17: ['Fortress of Will'],
    19: ['Infinite Mind', 'Legendary Spellcaster'],
  },
  classFeats: [2, 4, 6, 8, 10, 12, 14, 16, 18, 20],
})
