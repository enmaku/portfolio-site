import { ladder, LEVELS } from './ladder.js'

ladder({
  class: 'Exemplar',
  source: 'War of Immortals p. 28, Exemplar: Initial Proficiencies, Class Features',
  key: 'str',
  hp: 10,
  skills: { fixed: ['religion'], additional: 3 },
  ranks: {
    perception: { 1: 'trained', 9: 'expert', 17: 'master' }, // Perception Expertise, Mastery
    fortitude: { 1: 'expert', 15: 'master' }, // Mortality Reforged
    reflex: { 1: 'trained', 9: 'expert' }, // Divine Premonition
    will: { 1: 'expert', 7: 'master', 13: 'legendary' }, // Unassailable Soul, Greater Unassailable Soul
    classDc: { 1: 'trained', 9: 'expert', 17: 'master' }, // Godly Expertise, Deific Mastery
    unarmored: { 1: 'trained', 13: 'expert', 19: 'master' }, light: { 1: 'trained', 13: 'expert', 19: 'master' }, // Burnished Armor
    medium: { 1: 'trained', 13: 'expert', 19: 'master' },
    unarmed: { 1: 'trained', 5: 'expert', 13: 'master' }, simple: { 1: 'trained', 5: 'expert', 13: 'master' }, // Weapon Expertise, Divine Weapon Mastery
    martial: { 1: 'trained', 5: 'expert', 13: 'master' },
  },
  features: {
    1: ['Divine Spark and Ikons', 'Humble Strikes', 'Shield Block'],
    3: ['Root Epithet'],
    5: ['Weapon Expertise'],
    7: ['Dominion Epithet', 'Spirit Striking', 'Unassailable Soul'],
    9: ['Divine Premonition', 'Godly Expertise', 'Perception Expertise'],
    13: ['Burnished Armor Expertise', 'Divine Weapon Mastery', 'Greater Unassailable Soul'],
    15: ['Greater Spirit Striking', 'Mortality Reforged', 'Sovereignty Epithet'],
    17: ['Deific Mastery', 'Perception Mastery'],
    19: ['Burnished Armor Mastery'],
  },
  classFeats: [1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20],
  skillFeats: LEVELS.filter((l) => l % 2 === 0),
  skillIncreases: LEVELS.filter((l) => l % 2 === 1 && l > 1),
})
