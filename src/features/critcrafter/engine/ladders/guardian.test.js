import { ladder, LEVELS } from './ladder.js'

ladder({
  class: 'Guardian',
  source: 'Pathfinder Battlecry!, Guardian: Initial Proficiencies, Class Features',
  key: 'str',
  hp: 12,
  skills: { fixed: ['athletics'], additional: 3 },
  ranks: {
    perception: { 1: 'trained', 7: 'expert' }, // Reaction Time
    fortitude: { 1: 'expert', 9: 'master' }, // Battle Hardened
    reflex: { 1: 'trained', 7: 'expert' }, // Reflex Expertise
    will: { 1: 'expert', 17: 'master' }, // Unyielding Resolve
    classDc: { 1: 'trained', 9: 'expert', 19: 'master' }, // Guardian Expertise, Guardian Mastery
    unarmored: { 1: 'trained', 11: 'expert', 15: 'master' }, light: { 1: 'trained', 11: 'expert', 15: 'master' }, // Unbreakable Mastery, Legend
    medium: { 1: 'trained', 5: 'expert', 11: 'master', 15: 'legendary' }, heavy: { 1: 'trained', 5: 'expert', 11: 'master', 15: 'legendary' },
    unarmed: { 1: 'trained', 5: 'expert', 13: 'master' }, simple: { 1: 'trained', 5: 'expert', 13: 'master' }, // Weapon Expertise, Mastery
    martial: { 1: 'trained', 5: 'expert', 13: 'master' },
  },
  features: {
    1: ["Guardian's Armor", "Guardian's Techniques", 'Shield Block', 'Taunt'],
    3: ['Tough To Kill'],
    5: ['Unbreakable Expertise', 'Weapon Expertise'],
    7: ['Reaction Time', 'Reflex Expertise'],
    9: ['Battle Hardened', 'Guardian Expertise'],
    11: ['Unbreakable Mastery', 'Weapon Specialization'],
    13: ['Weapon Mastery'],
    15: ['Unbreakable Legend'],
    17: ['Greater Weapon Specialization', 'Unyielding Resolve'],
    19: ['Guardian Mastery'],
  },
  classFeats: [1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20],
  skillFeats: LEVELS.filter((l) => l % 2 === 0),
  skillIncreases: LEVELS.filter((l) => l % 2 === 1 && l > 1),
})
