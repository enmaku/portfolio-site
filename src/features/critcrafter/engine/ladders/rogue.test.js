import { ladder, LEVELS } from './ladder.js'

ladder({
  class: 'Rogue',
  source: 'Player Core, Rogue: Initial Proficiencies, Class Features, Table of Rogue advancement',
  key: 'dex',
  hp: 8,
  skills: { fixed: ['stealth', 'thievery'], additional: 7 }, // Stealth, and Thievery from the thief racket
  ranks: {
    perception: { 1: 'expert', 7: 'master', 13: 'legendary' }, // Perception Mastery, Perception Legend
    fortitude: { 1: 'trained', 9: 'expert' }, // Rogue Resilience
    reflex: { 1: 'expert', 7: 'master', 13: 'legendary' }, // Evasive Reflexes, Greater Rogue Reflexes
    will: { 1: 'expert', 17: 'master' }, // Agile Mind
    classDc: { 1: 'trained', 11: 'expert', 19: 'master' }, // Rogue Expertise, Master Strike
    // Light Armor Expertise, Light Armor Mastery
    unarmored: { 1: 'trained', 13: 'expert', 19: 'master' }, light: { 1: 'trained', 13: 'expert', 19: 'master' },
    // Weapon Tricks, Master Tricks
    unarmed: { 1: 'trained', 5: 'expert', 13: 'master' }, simple: { 1: 'trained', 5: 'expert', 13: 'master' }, martial: { 1: 'trained', 5: 'expert', 13: 'master' },
  },
  features: {
    1: ["Rogue's Racket", 'Sneak Attack', 'Surprise Attack'],
    3: ['Deny Advantage'],
    5: ['Weapon Tricks'],
    7: ['Evasive Reflexes', 'Perception Mastery', 'Weapon Specialization'],
    9: ['Debilitating Strike', 'Rogue Resilience'],
    11: ['Rogue Expertise'],
    13: ['Greater Rogue Reflexes', 'Light Armor Expertise', 'Master Tricks', 'Perception Legend'],
    15: ['Double Debilitation', 'Greater Weapon Specialization'],
    17: ['Agile Mind'],
    19: ['Light Armor Mastery', 'Master Strike'],
  },
  classFeats: [1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20],
  skillFeats: LEVELS,
  skillIncreases: LEVELS.filter((l) => l > 1),
  choices: { 'granted:class:rogues-racket': 'Thief' },
})
