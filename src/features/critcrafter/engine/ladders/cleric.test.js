// The cleric, Player Core pg. 108-117: advancement table, initial proficiencies, class features and both doctrines.
import { ladder } from './ladder.js'

const COMMON = {
  class: 'Cleric', source: 'Player Core pg. 108', key: 'wis', hp: 8,
  // Religion, and the deity's skill besides these (Deity).
  skills: { fixed: ['religion'], additional: 2 },
  classFeats: [2, 4, 6, 8, 10, 12, 14, 16, 18, 20],
}
const FEATURES = (first, second, third, fourth, fifth, final) => ({
  1: ['Deity (Cleric)', 'Cleric Spellcasting', 'Doctrine', 'First Doctrine', 'Divine Font', ...first], 3: ['Second Doctrine', ...second], 5: ['Perception Expertise'],
  7: ['Third Doctrine', ...third], 9: ['Resolute Faith'], 11: ['Fourth Doctrine', 'Reflex Expertise', ...fourth], 13: ['Divine Defense', 'Weapon Specialization'],
  15: ['Fifth Doctrine', ...fifth], 19: ['Final Doctrine', 'Miraculous Spell', ...final],
})
const SAME = {
  perception: { 1: 'trained', 5: 'expert' }, reflex: { 1: 'trained', 11: 'expert' }, classDc: { 1: 'trained' },
}
const ORIGIN = (deity, doctrine) => ({ 'granted:class:deity-cleric': deity, 'granted:class:doctrine': doctrine, 'class:divine-font#divineFont': 'heal' })

ladder({
  ...COMMON,
  choices: ORIGIN('Iomedae', 'Cloistered Cleric'),
  ranks: {
    ...SAME,
    fortitude: { 1: 'trained', 3: 'expert' }, will: { 1: 'expert', 9: 'master' },
    unarmored: { 1: 'trained', 13: 'expert' },
    unarmed: { 1: 'trained', 11: 'expert' }, simple: { 1: 'trained', 11: 'expert' },
    spellcasting: { 1: 'trained', 7: 'expert', 15: 'master', 19: 'legendary' },
  },
  // Iomedae's longsword, a martial weapon.
  gear: { 'equipment:longsword': { 1: 'trained', 11: 'expert' } },
  features: FEATURES([], [], [], [], [], []),
})

ladder({
  ...COMMON,
  choices: ORIGIN('Iomedae', 'Warpriest'),
  ranks: {
    ...SAME,
    fortitude: { 1: 'expert', 15: 'master' }, will: { 1: 'expert', 9: 'master' },
    unarmored: { 1: 'trained', 13: 'expert' }, light: { 1: 'trained', 13: 'expert' }, medium: { 1: 'trained', 13: 'expert' },
    unarmed: { 1: 'trained', 7: 'expert' }, simple: { 1: 'trained', 7: 'expert' }, martial: { 3: 'trained', 7: 'expert' },
    spellcasting: { 1: 'trained', 11: 'expert', 19: 'master' },
  },
  gear: { 'equipment:longsword': { 1: 'trained', 7: 'expert', 19: 'master' } },
  features: FEATURES([], [], [], [], [], []),
})
