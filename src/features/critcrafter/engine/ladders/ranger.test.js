import { ladder } from './ladder.js'

ladder({
  class: 'Ranger',
  source: 'Pathfinder Player Core, Ranger: Initial Proficiencies, Class Features',
  key: 'dex',
  hp: 10,
  skills: { fixed: ['nature', 'survival'], additional: 4 },
  ranks: {
    perception: { 1: 'expert', 7: 'master', 15: 'legendary' }, // Perception Mastery, Perception Legend
    fortitude: { 1: 'expert', 11: 'master' }, // Warden's Endurance
    reflex: { 1: 'expert', 7: 'master', 15: 'legendary' }, // Natural Reflexes, Greater Natural Reflexes
    will: { 1: 'trained', 3: 'expert' }, // Will Expertise
    classDc: { 1: 'trained', 9: 'expert', 17: 'master' }, // Ranger Expertise, Masterful Hunter
    unarmored: { 1: 'trained', 11: 'expert', 19: 'master' }, light: { 1: 'trained', 11: 'expert', 19: 'master' }, // Medium Armor Expertise, Mastery
    medium: { 1: 'trained', 11: 'expert', 19: 'master' },
    unarmed: { 1: 'trained', 5: 'expert', 13: 'master' }, simple: { 1: 'trained', 5: 'expert', 13: 'master' }, // Ranger Weapon Expertise, Weapon Mastery
    martial: { 1: 'trained', 5: 'expert', 13: 'master' },
  },
  features: {
    1: ['Hunt Prey', "Hunter's Edge"],
    3: ['Will Expertise'],
    5: ['Ranger Weapon Expertise', 'Trackless Journey'],
    7: ['Natural Reflexes', 'Perception Mastery', 'Weapon Specialization'],
    9: ["Nature's Edge", 'Ranger Expertise'],
    11: ['Medium Armor Expertise', 'Unimpeded Journey', "Warden's Endurance"],
    13: ['Martial Weapon Mastery'],
    15: ['Greater Natural Reflexes', 'Greater Weapon Specialization', 'Perception Legend'],
    17: ['Masterful Hunter'],
    19: ['Medium Armor Mastery', 'Swift Prey'],
  },
  classFeats: [1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20],
})
