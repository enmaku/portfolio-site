import { ladder } from './ladder.js'

// Crossbows and firearms are two ranks ahead of the other weapons of their category.
const EXPERTLY = { 1: 'expert', 5: 'master', 13: 'legendary' }

ladder({
  class: 'Gunslinger',
  source: 'Guns & Gears (Remastered) pg. 105, Gunslinger: Initial Proficiencies, Class Features',
  key: 'dex',
  hp: 8,
  choices: { 'granted:class:gunslingers-way': 'Way of the Sniper' },
  skills: { fixed: ['stealth'], additional: 3 },
  ranks: {
    perception: { 1: 'expert', 7: 'master', 19: 'legendary' }, // Perception Mastery, Perception Legend
    fortitude: { 1: 'expert', 17: 'master' }, // Lead Constitution
    reflex: { 1: 'expert', 11: 'master' }, // Blast Dodger
    will: { 1: 'trained', 3: 'expert' }, // Stubborn
    classDc: { 1: 'trained', 9: 'expert', 17: 'master' }, // Gunslinger Expertise, Shootist's Edge
    // Medium Armor Expertise, Medium Armor Mastery
    unarmored: { 1: 'trained', 13: 'expert', 19: 'master' }, light: { 1: 'trained', 13: 'expert', 19: 'master' }, medium: { 1: 'trained', 13: 'expert', 19: 'master' },
    // Gunslinger Weapon Mastery, Gunslinging Legend
    unarmed: { 1: 'trained', 5: 'expert', 13: 'master' }, simple: { 1: 'trained', 5: 'expert', 13: 'master' }, martial: { 1: 'trained', 5: 'expert', 13: 'master' },
  },
  gear: { 'equipment:crossbow': EXPERTLY, 'equipment:arbalest': EXPERTLY, 'equipment:clan-pistol': EXPERTLY },
  features: {
    1: ["Gunslinger's Way", "Slinger's Precision"],
    3: ['Stubborn'],
    5: ['Gunslinger Weapon Mastery'],
    7: ['Perception Mastery', 'Weapon Specialization'],
    9: ['Advanced Deed', 'Gunslinger Expertise'],
    11: ['Blast Dodger'],
    13: ['Gunslinging Legend', 'Medium Armor Expertise'],
    15: ['Greater Deed', 'Greater Weapon Specialization'],
    17: ['Lead Constitution', "Shootist's Edge"],
    19: ['Medium Armor Mastery', 'Perception Legend'],
  },
  classFeats: [1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20],
})
