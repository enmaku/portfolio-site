import { ladder } from './ladder.js'

ladder({
  class: 'Inventor',
  source: 'Guns & Gears (Remastered) pg. 15, Inventor: Initial Proficiencies, Class Features',
  key: 'int',
  hp: 8,
  choices: { 'granted:class:innovation': 'Construct Innovation' },
  skills: { fixed: ['crafting'], additional: 3 },
  ranks: {
    perception: { 1: 'trained', 13: 'expert' }, // Perception Expertise (Alertness)
    fortitude: { 1: 'expert', 17: 'master' }, // Anvil's Hardness (Juggernaut)
    reflex: { 1: 'trained', 7: 'expert' }, // Reflex Expertise
    will: { 1: 'expert', 11: 'master' }, // Churning Mind (Resolve)
    classDc: { 1: 'trained', 9: 'expert', 17: 'master' }, // Inventive Expertise, Inventive Mastery
    // Medium Armor Expertise, Medium Armor Mastery
    unarmored: { 1: 'trained', 11: 'expert', 19: 'master' }, light: { 1: 'trained', 11: 'expert', 19: 'master' }, medium: { 1: 'trained', 11: 'expert', 19: 'master' },
    // Inventor Weapon Expertise, Inventor Weapon Mastery
    unarmed: { 1: 'trained', 5: 'expert', 13: 'master' }, simple: { 1: 'trained', 5: 'expert', 13: 'master' }, martial: { 1: 'trained', 5: 'expert', 13: 'master' },
  },
  features: {
    1: ['Innovation', 'Overdrive', 'Explode', 'Peerless Inventor', 'Shield Block'],
    3: ['Expert Overdrive', 'Reconfigure'],
    5: ['Inventor Weapon Expertise'],
    7: ['Breakthrough Innovation', 'Master Overdrive', 'Reflex Expertise', 'Weapon Specialization'],
    9: ['Inventive Expertise', 'Offensive Boost'],
    11: ['Churning Mind', 'Medium Armor Expertise'],
    13: ['Complete Reconfiguration', 'Inventor Weapon Mastery', 'Perception Expertise'],
    15: ['Greater Weapon Specialization', 'Legendary Overdrive', 'Revolutionary Innovation'],
    17: ["Anvil's Hardness", 'Inventive Mastery'],
    19: ['Infinite Invention', 'Medium Armor Mastery'],
  },
  classFeats: [1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20],
})
