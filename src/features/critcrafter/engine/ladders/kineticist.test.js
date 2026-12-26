import { ladder } from './ladder.js'

ladder({
  class: 'Kineticist',
  source: 'Rage of Elements, Kineticist: Initial Proficiencies, Class Features',
  key: 'con',
  hp: 8,
  choices: { 'class:kinetic-gate#kineticGate': 'dual-gate', 'granted:class:kinetic-gate:elementOne': 'Fire Gate', 'granted:class:kinetic-gate:elementTwo': 'Water Gate' },
  skills: { fixed: ['nature'], additional: 3 },
  ranks: {
    perception: { 1: 'trained', 9: 'expert' }, // Perception Expertise
    fortitude: { 1: 'expert', 7: 'master', 15: 'legendary' }, // Kinetic Durability, Greater Kinetic Durability
    reflex: { 1: 'expert', 11: 'master' }, // Kinetic Quickness
    will: { 1: 'trained', 3: 'expert' }, // Will Expertise
    classDc: { 1: 'trained', 7: 'expert', 15: 'master', 19: 'legendary' }, // Kinetic Expertise, Mastery and Legend
    // Light Armor Expertise, Light Armor Mastery
    unarmored: { 1: 'trained', 13: 'expert', 19: 'master' }, light: { 1: 'trained', 13: 'expert', 19: 'master' },
    unarmed: { 1: 'trained', 11: 'expert' }, simple: { 1: 'trained', 11: 'expert' }, // Weapon Expertise
  },
  features: {
    1: ['Impulses', 'Kinetic Aura', 'Kinetic Gate'],
    3: ['Extract Element', 'Will Expertise'],
    5: ["Gate's Threshold"],
    7: ['Kinetic Durability', 'Kinetic Expertise'],
    9: ['Perception Expertise', "Second Gate's Threshold"],
    11: ['Kinetic Quickness', 'Reflow Elements', 'Weapon Expertise'],
    13: ['Light Armor Expertise', "Third Gate's Threshold", 'Weapon Specialization'],
    15: ['Greater Kinetic Durability', 'Kinetic Mastery'],
    17: ['Double Reflow', "Fourth Gate's Threshold"],
    19: ['Final Gate', 'Kinetic Legend', 'Light Armor Mastery'],
  },
  classFeats: [1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20],
})
