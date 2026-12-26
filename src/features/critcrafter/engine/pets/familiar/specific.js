// Player Core 2's specific familiars: how many abilities each takes, which it is given, and what else it does. The descriptions
// are summaries in our own words.
const book = (page) => ({ title: 'Pathfinder Player Core 2', source: `pg. ${page}`, license: 'ORC', remaster: true })

export const SPECIFIC = {
  'aeon-wyrd': {
    name: 'Aeon Wyrd', required: 3, granted: ['construct', 'flier'], land: null, ...book(170),
    unique: [['Aeon Stone Reservoir', 'It can hold an aeon stone for you.'], ['Can\'t Walk', 'It has no land Speed.'], ['Crystalline', 'Weakness to sonic equal to your level.']],
  },
  'fey-dragonet': {
    name: 'Fey Dragonet', required: 5, granted: ['darkvision', 'flier', 'manual-dexterity', 'speech', 'touch-telepathy'], ...book(170),
    unique: [['Euphoric Breath', 'Two actions, once an hour: a breath that leaves creatures stupefied or slowed.']],
  },
  homunculus: {
    name: 'Homunculus', required: 6, granted: ['construct', 'darkvision', 'manual-dexterity', 'poison-reservoir'], ...book(171),
    choice: { label: 'Porter', of: ['item-delivery', 'valet'] },
    unique: [['Blood Link', 'You take 2d10 mental damage if it is destroyed.']],
  },
  imp: {
    name: 'Imp', required: 7, granted: ['darkvision', 'flier', 'manual-dexterity', 'resistance', 'skilled', 'speech', 'touch-telepathy'],
    options: { resistance: ['poison'], skilled: 'deception' }, ...book(171),
    unique: [['Fiendish Temptation', 'Once a day, it offers a creature a boon.'], ['Imp Invisibility', 'Once an hour, it turns itself invisible as a divine innate spell.']],
  },
  pipefox: {
    name: 'Pipefox', required: 5, granted: ['climber', 'darkvision', 'second-opinion', 'skilled', 'speech'], ...book(171),
    unique: [['Scholarly Linguist', 'It speaks every language you know and one more common language.']],
  },
  poppet: {
    name: 'Poppet', required: 1, granted: ['construct'], ...book(171),
    unique: [['Flammable', 'Weakness to fire equal to your level; one familiar ability can remove it for the day.']],
  },
  spellslime: {
    name: 'Spellslime', required: 4, granted: ['climber', 'darkvision', 'tough'], slots: true, ac: 10, ...book(171),
    unique: [['Magic Scent', 'It can smell magic.'], ['Ooze Defense', 'AC is 10 + your level. Immune to critical hits and precision damage.'],
      ['Slime Rejuvenation', 'When you Refocus it regains 2 Hit Points per level.']],
  },
}
