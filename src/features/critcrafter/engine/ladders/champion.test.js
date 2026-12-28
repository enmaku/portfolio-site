import { ladder } from './ladder.js'

ladder({
  class: 'Champion',
  source: 'Pathfinder Player Core 2, Champion: Initial Proficiencies, Champion Advancement',
  key: 'str',
  hp: 10,
  skills: { fixed: ['religion'], additional: 2 },
  choices: { 'granted:class:deity-champion': 'Sarenrae' },
  ranks: {
    perception: { 1: 'trained', 11: 'expert' }, // Perception Expertise
    fortitude: { 1: 'expert', 9: 'master' }, // Sacred Body
    reflex: { 1: 'trained', 9: 'expert' }, // Reflex Expertise
    will: { 1: 'expert', 11: 'master' }, // Divine Will
    classDc: { 1: 'trained', 9: 'expert', 17: 'master' }, // Champion Expertise, Champion Mastery
    spellcasting: { 1: 'trained', 9: 'expert', 17: 'master' },
    unarmored: { 1: 'trained', 7: 'expert', 13: 'master', 17: 'legendary' }, // Armor Expertise, Armor Mastery, Legendary Armor
    light: { 1: 'trained', 7: 'expert', 13: 'master', 17: 'legendary' },
    medium: { 1: 'trained', 7: 'expert', 13: 'master', 17: 'legendary' },
    heavy: { 1: 'trained', 7: 'expert', 13: 'master', 17: 'legendary' },
    unarmed: { 1: 'trained', 5: 'expert', 13: 'master' }, // Weapon Expertise, Weapon Mastery
    simple: { 1: 'trained', 5: 'expert', 13: 'master' },
    martial: { 1: 'trained', 5: 'expert', 13: 'master' },
  },
  features: {
    1: ['Cause', 'Deity (Champion)', 'Devotion Spells', 'Shield Block'],
    3: ['Blessing of the Devoted'],
    5: ['Weapon Expertise'],
    7: ['Armor Expertise', 'Weapon Specialization'],
    9: ['Champion Expertise', 'Reflex Expertise', 'Relentless Reaction', 'Sacred Body'],
    11: ['Divine Will', 'Exalted Reaction', 'Perception Expertise'],
    13: ['Armor Mastery', 'Martial Weapon Mastery'],
    15: ['Greater Weapon Specialization'],
    17: ['Champion Mastery', 'Legendary Armor'],
    19: ["Hero's Defiance"],
  },
  classFeats: [1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20],
})
