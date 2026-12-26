import { ladder, LEVELS } from './ladder.js'

ladder({
  class: 'Investigator',
  source: 'Player Core 2 pg. 100, Investigator: Initial Proficiencies, Class Features',
  key: 'int',
  hp: 8,
  choices: { 'granted:class:methodology': 'Forensic Medicine Methodology' },
  skills: { fixed: ['society'], additional: 4 },
  ranks: {
    perception: { 1: 'expert', 7: 'master', 13: 'legendary' }, // Vigilant Senses, Incredible Senses
    fortitude: { 1: 'trained', 9: 'expert' },
    reflex: { 1: 'expert', 15: 'master' }, // Savvy Reflexes
    will: { 1: 'expert', 11: 'master', 17: 'legendary' }, // Dogged Will, Greater Dogged Will
    classDc: { 1: 'trained', 9: 'expert', 19: 'master' }, // Investigator Expertise, Master Detective
    unarmored: { 1: 'trained', 13: 'expert', 19: 'master' }, light: { 1: 'trained', 13: 'expert', 19: 'master' },
    unarmed: { 1: 'trained', 5: 'expert', 13: 'master' }, simple: { 1: 'trained', 5: 'expert', 13: 'master' },
    martial: { 1: 'trained', 5: 'expert', 13: 'master' },
  },
  features: {
    1: ['Devise a Stratagem', 'Methodology', 'On the Case', 'Strategic Strike'],
    3: ['Keen Recollection', 'Skillful Lessons'],
    5: ['Weapon Expertise'],
    7: ['Perception Mastery', 'Weapon Specialization'], // the book's Vigilant Senses
    9: ['Fortitude Expertise', 'Investigator Expertise'],
    11: ['Deductive Improvisation', 'Dogged Will'],
    13: ['Light Armor Expertise', 'Martial Weapon Mastery', 'Perception Legend'],
    15: ['Greater Weapon Specialization', 'Savvy Reflexes'],
    17: ['Greater Dogged Will'],
    19: ['Light Armor Mastery', 'Master Detective'],
  },
  classFeats: [1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20],
  skillFeats: LEVELS.filter((l) => l > 1), // the even levels', and Skillful Lessons' at the odd ones from 3
  skillIncreases: LEVELS.filter((l) => l > 1),
})
