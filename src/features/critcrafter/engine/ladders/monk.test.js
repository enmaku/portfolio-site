import { ladder } from './ladder.js'

ladder({
  class: 'Monk',
  source: 'Player Core 2 pg. 144, Monk: Initial Proficiencies, Class Features',
  key: 'dex',
  hp: 10,
  choices: {
    'class:path-to-perfection#pathToPerfection': 'fortitude',
    'class:second-path-to-perfection#pathToPerfection': 'reflex',
    'class:third-path-to-perfection#pathToPerfection': 'fortitude',
  },
  skills: { additional: 4 },
  ranks: {
    perception: { 1: 'trained', 5: 'expert' }, // Perception Expertise
    fortitude: { 1: 'expert', 7: 'master', 15: 'legendary' }, // Path to Perfection, Third Path
    reflex: { 1: 'expert', 11: 'master' }, // Second Path to Perfection
    will: { 1: 'expert' },
    classDc: { 1: 'trained', 9: 'expert', 17: 'master' }, // Monk Expertise, Graceful Legend
    unarmored: { 1: 'expert', 13: 'master', 17: 'legendary' }, // Graceful Mastery, Graceful Legend
    unarmed: { 1: 'trained', 5: 'expert', 13: 'master' }, // Expert Strikes, Master Strikes
    simple: { 1: 'trained', 5: 'expert', 13: 'master' },
  },
  features: {
    1: ['Flurry of Blows', 'Powerful Fist'],
    3: ['Incredible Movement', 'Mystic Strikes'],
    5: ['Expert Strikes', 'Perception Expertise'],
    7: ['Path to Perfection', 'Weapon Specialization'],
    9: ['Metal Strikes', 'Monk Expertise'],
    11: ['Second Path to Perfection'],
    13: ['Graceful Mastery', 'Master Strikes'],
    15: ['Greater Weapon Specialization', 'Third Path to Perfection'],
    17: ['Adamantine Strikes', 'Graceful Legend'],
    19: ['Perfected Form'],
  },
  classFeats: [1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20],
  // Incredible Movement: +10 at 3, +15 at 7, +20 at 11, +25 at 15, +30 at 19, on a human's 25.
  numbers: { speed: { 1: 25, 5: 35, 10: 40, 15: 50, 20: 55 } },
})
