// The summoner, Impossible Magic pg. 63-66: advancement table, initial proficiencies and class features. The eidolon's type
// decides two of the trained skills; a Beast eidolon gives Intimidation and Nature.
import { ladder } from './ladder.js'

ladder({
  class: 'Summoner', source: 'Impossible Magic pg. 63', key: 'cha', hp: 10,
  choices: { 'granted:class:eidolon': 'Beast Eidolon' },
  skills: { fixed: ['intimidation', 'nature'], additional: 3 },
  ranks: {
    perception: { 1: 'trained', 3: 'expert' },
    fortitude: { 1: 'expert', 11: 'master' }, reflex: { 1: 'trained', 9: 'expert' }, will: { 1: 'expert', 15: 'master' },
    classDc: { 1: 'trained' },
    unarmored: { 1: 'trained', 13: 'expert' },
    unarmed: { 1: 'trained', 11: 'expert' }, simple: { 1: 'trained', 11: 'expert' },
    spellcasting: { 1: 'trained', 9: 'expert', 17: 'master' },
  },
  features: {
    1: ['Eidolon', 'Evolution Feat', 'Link Spells', 'Spell Repertoire', 'Summoner Spellcasting'],
    3: ['Shared Vigilance', 'Signature Spells'], 5: ['Eidolon Unarmed Expertise'], 7: ['Eidolon Symbiosis', 'Eidolon Weapon Specialization'],
    9: ['Expert Spellcaster', 'Shared Reflexes'], 11: ['Eidolon Defensive Expertise', 'Simple Weapon Expertise', 'Twin Juggernauts'],
    13: ['Defensive Robes', 'Eidolon Unarmed Mastery', 'Weapon Specialization'], 15: ['Greater Eidolon Specialization', 'Shared Resolve'],
    17: ['Eidolon Transcendence', 'Master Spellcaster'], 19: ['Eidolon Defensive Mastery', 'Instant Manifestation'],
  },
  classFeats: [2, 4, 6, 8, 10, 12, 14, 16, 18, 20],
})
