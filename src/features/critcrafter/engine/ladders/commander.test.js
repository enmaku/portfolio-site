import { ladder } from './ladder.js'

ladder({
  class: 'Commander',
  source: 'Pathfinder Battlecry!, Commander: Initial Proficiencies, Class Features',
  key: 'int',
  hp: 8,
  skills: { fixed: ['society', 'lore:Warfare'], additional: 2 },
  ranks: {
    perception: { 1: 'expert', 13: 'master' }, // Perception Mastery
    fortitude: { 1: 'trained', 9: 'expert' }, // Fortitude Expertise
    reflex: { 1: 'expert', 15: 'master' }, // Battlefield Intuition
    will: { 1: 'expert', 11: 'master' }, // Commanding Will
    classDc: { 1: 'trained', 7: 'expert', 15: 'master', 19: 'legendary' }, // Expert, Master, Legendary Tactician
    unarmored: { 1: 'trained', 11: 'expert', 17: 'master' }, light: { 1: 'trained', 11: 'expert', 17: 'master' }, // Armor Expertise, Mastery
    medium: { 1: 'trained', 11: 'expert', 17: 'master' }, heavy: { 1: 'trained', 11: 'expert', 17: 'master' },
    unarmed: { 1: 'trained', 5: 'expert', 13: 'master' }, simple: { 1: 'trained', 5: 'expert', 13: 'master' }, // Military Expertise, Weapon Mastery
    martial: { 1: 'trained', 5: 'expert', 13: 'master' },
  },
  // Warfare Lore: trained, expert at 3 (Warfare Expertise), master at 7, legendary at 15.
  numbers: { 'skill:lore:Warfare': { 1: 4 + 2 + 1, 5: 4 + 4 + 5, 10: 5 + 6 + 10, 15: 5 + 8 + 15, 20: 6 + 8 + 20 } },
  features: {
    1: ["Commander's Banner", 'Drilled Reactions', 'Shield Block', 'Tactics'],
    3: ['Warfare Expertise'],
    5: ['Military Expertise'],
    7: ['Expert Tactician', 'Weapon Specialization'],
    9: ['Fortitude Expertise'],
    11: ['Armor Expertise', 'Commanding Will'],
    13: ['Perception Mastery', 'Weapon Mastery'],
    15: ['Battlefield Intuition', 'Greater Weapon Specialization', 'Master Tactician'],
    17: ['Armor Mastery'],
    19: ['Legendary Tactician'],
  },
  classFeats: [1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20],
})
