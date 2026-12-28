// Captain followers. Pathfinder Battlecry! pg. 76-83 (ORC): the follower rules, the Captain archetype's feats, and the
// berserker, medic, scout, sharpshooter and shieldbearer types (pg. 78-81). The adept type is from Pathfinder #223: Hell's
// Destiny pg. 229 (ORC). Checked against Archives of Nethys; the numbers and names are the books', the summaries our own.
//
// Each type has its novice statistics and what each advancement changes. `attributes` are modifiers in the order
// Str, Dex, Con, Int, Wis, Cha; `armor` is [item bonus, Dexterity cap]; `ranks` are 1 trained, 2 expert, 3 master.

export const BOOK = { title: 'Pathfinder Battlecry!', license: 'ORC', pages: 'pg. 76-83' }
export const ADEPT_BOOK = { title: 'Pathfinder #223: Hell’s Destiny', license: 'ORC', pages: 'pg. 229' }

export const DEDICATION = 'captain-dedication'
export const ADDITIONAL = 'additional-follower'
export const LEADER = 'leader-of-all'
export const MAX_FOLLOWERS = 4
/** Which feats advance every follower, in order: index + 1 is the tier. */
export const TIER_FEATS = ['experienced-follower', 'veteran-follower', 'exceptional-follower']
export const TIERS = ['Novice', 'Experienced', 'Veteran', 'Exceptional']

export const ADDED_DAMAGE = 'additional damage'
const tiered = (values) => (tier) => values[tier]
const sword = (name, die, traits, dice, extra, more = {}) => ({ name, traits, die, type: 'slashing', dice: tiered(dice), extra: tiered(extra), ...more })

export const TYPES = {
  berserker: {
    name: 'Berserker', hp: 8,
    attributes: [[3, 0, 2, 0, 0, 2], [4, 0, 3, 0, 0, 2], [4, 0, 4, 0, 1, 3], [5, 1, 4, 0, 2, 4]],
    armor: [[3, 2], [3, 2], [4, 2], [5, 2]],
    saves: { fortitude: [1, 2, 2, 3], reflex: [1, 1, 1, 2], will: [1, 2, 2, 3] }, perception: [1, 1, 2, 2],
    skills: { athletics: [1, 1, 2, 3], intimidation: [1, 1, 2, 2], 'lore:Warfare': [1, 1, 2, 2] }, skillItems: {},
    strikes: [sword('Falchion', 10, ['forceful', 'sweep'], [1, 2, 2, 3], [0, 0, 3, 6])],
    abilities: (t) => [
      ['Berserker’s fury', `Taking damage gives it a +${[1, 2, 3, 4][t]} status bonus to its next damage roll before the end of your next turn.`],
      ...(t >= 2 ? [['Reckless Attack', 'Free action, once per turn, when you Direct it: +1 circumstance to its next attack roll this turn, and it is off-guard until the start of your next turn.']] : []),
      ...(t >= 3 ? [['Share the Pain', 'It gains a reaction when Directed: when critically hit by a creature within reach, it makes a melee Strike against it.']] : []),
    ],
  },
  medic: {
    name: 'Medic', hp: 6,
    attributes: [[0, 2, 1, 1, 3, 0], [0, 3, 1, 1, 4, 0], [1, 4, 2, 1, 4, 0], [2, 4, 3, 2, 5, 0]],
    armor: [[1, 4], [1, 4], [2, 4], [3, 4]],
    saves: { fortitude: [1, 2, 2, 3], reflex: [1, 1, 1, 2], will: [1, 2, 2, 3] }, perception: [1, 1, 2, 2],
    skills: { 'lore:Herbalism': [1, 1, 2, 2], medicine: [1, 2, 3, 3], nature: [1, 1, 2, 2], survival: [1, 1, 2, 2], acrobatics: [0, 0, 0, 2] },
    skillItems: { medicine: [0, 0, 1, 2] },
    strikes: [{
      name: 'Scalpel', traits: ['agile', 'deadly d8', 'finesse', 'versatile S'], die: 4, type: 'piercing', dice: tiered([1, 2, 2, 3]), extra: tiered([0, 0, 2, 4]),
      rider: tiered(['', '1 persistent bleed (1d6 on a critical hit)', '1 persistent bleed (1d6 on a critical hit)', '2 persistent bleed (2d6 on a critical hit)']),
    }],
    abilities: (t) => [
      ['Battle Medicine', `It has the Battle Medicine feat and a healer’s toolkit.${t === 1 || t === 2 ? ' Once a day it can use it on a creature that is temporarily immune.' : t === 3 ? ' Once an hour it can use it on a creature that is temporarily immune.' : ''}`],
      ...(t >= 2 ? [['Medic’s Treatment', 'One action: a Medicine counteract check, at half your level, against an adjacent creature’s clumsy, enfeebled, sickened or stupefied condition. Success reduces it by 1, a critical success by 2; a critical failure raises it by 1.']] : []),
      ...(t >= 3 ? [['Quick Treatment', 'One action, once per round: it Strides, then uses Administer First Aid, Battle Medicine, Medic’s Treatment or Treat Poison.']] : []),
    ],
  },
  scout: {
    name: 'Scout', hp: 6,
    attributes: [[1, 3, 1, 0, 2, 0], [1, 4, 1, 0, 3, 0], [2, 4, 2, 1, 3, 0], [3, 5, 3, 1, 4, 0]],
    armor: [[1, 4], [1, 4], [2, 4], [3, 4]],
    saves: { fortitude: [1, 1, 1, 2], reflex: [1, 2, 2, 3], will: [1, 2, 2, 3] }, perception: [1, 2, 2, 3],
    skills: { acrobatics: [1, 1, 2, 2], stealth: [1, 1, 2, 3], survival: [1, 1, 2, 2] }, skillItems: { stealth: [0, 0, 1, 2] },
    lores: [{ key: 'lore:1', label: 'Lore (a settlement or a terrain)', ranks: [1, 1, 2, 2] }],
    strikes: [{ name: 'Shortsword', traits: ['agile', 'finesse', 'versatile S'], die: 6, type: 'piercing', dice: tiered([1, 2, 2, 3]), extra: tiered([0, 0, 2, 4]), rider: tiered(['1d4', '1d4', '1d6', '1d6'].map((d) => `${d} precision to off-guard targets`)) }],
    abilities: (t) => [
      ['Scouting', `It can Scout${t ? ' and Search' : ''} without using your exploration activity.${t >= 3 ? ' When it Scouts it also Avoids Notice and Searches.' : ''}`],
      ...(t >= 2 ? [['Exploit Injury', 'One action after a melee Strike hits an off-guard target: the target stays off-guard until the end of your next turn.']] : []),
    ],
  },
  sharpshooter: {
    name: 'Sharpshooter', hp: 4,
    attributes: [[0, 3, 1, 0, 2, 1], [0, 4, 1, 0, 3, 1], [0, 4, 2, 1, 3, 2], [0, 5, 3, 1, 4, 3]],
    armor: [[1, 4], [1, 4], [2, 4], [3, 4]],
    saves: { fortitude: [1, 2, 2, 2], reflex: [1, 2, 2, 3], will: [1, 1, 1, 3] }, perception: [1, 1, 2, 2],
    skills: { acrobatics: [1, 1, 2, 3], 'lore:Hunting': [1, 1, 2, 2], stealth: [1, 1, 2, 2], intimidation: [0, 0, 2, 2] }, skillItems: {},
    strikes: [{ name: 'Shortbow', traits: ['deadly d10', 'propulsive', 'range increment 60 feet', 'reload 0'], die: 6, type: 'piercing', ranged: true, propulsive: true, dice: tiered([1, 2, 2, 3]), extra: tiered([0, 0, 2, 4]) }],
    abilities: (t) => [
      ['Take Aim', `Two actions: a ranged Strike with a +2 circumstance bonus to the attack roll${t >= 2 ? ', ignoring the target’s concealment' : ''}.`],
      ...(t >= 1 ? [['Hampering shot', 'A creature damaged by its ranged Strike takes a –5-foot circumstance penalty to its Speeds for 1 round (–10 on a critical hit).']] : []),
      ...(t >= 3 ? [['Following Shot', 'Free action, once per turn, when it critically hits with a ranged Strike and wields a reload 0 weapon: another ranged Strike at the same multiple attack penalty.']] : []),
    ],
  },
  shieldbearer: {
    name: 'Shieldbearer', hp: 8,
    attributes: [[3, 1, 2, 0, 1, 0], [4, 1, 3, 0, 1, 0], [4, 1, 4, 1, 2, 0], [5, 2, 4, 2, 3, 0]],
    armor: [[5, 1], [5, 1], [6, 1], [7, 1]],
    saves: { fortitude: [1, 2, 2, 3], reflex: [1, 1, 1, 2], will: [1, 2, 2, 3] }, perception: [1, 1, 2, 2],
    skills: { athletics: [1, 1, 2, 3], survival: [1, 1, 2, 2], 'lore:Warfare': [1, 1, 2, 2], crafting: [0, 0, 2, 2], acrobatics: [0, 0, 0, 2] }, skillItems: {},
    strikes: [
      sword('Longsword', 8, ['versatile P'], [1, 2, 2, 3], [0, 0, 2, 4]),
      sword('Shield boss', 6, [], [1, 2, 2, 3], [0, 0, 2, 4], { type: 'bludgeoning' }),
    ],
    speed: { label: 'Heavy armor', value: -5 },
    shield: [{ hardness: 5, hp: 20, bt: 10 }, { hardness: 6, hp: 40, bt: 20 }, { hardness: 8, hp: 64, bt: 32 }, { hardness: 10, hp: 100, bt: 50 }],
    abilities: (t) => {
      const s = TYPES.shieldbearer.shield[t]
      return [
        ['Shield', `Hardness ${s.hardness}, HP ${s.hp}, BT ${s.bt}. It can Raise the Shield for +2 circumstance to AC, has Shield Block, and gains a reaction when Directed.`],
        ...(t >= 1 ? [['Defender', `With its shield raised it can Shield Block an attack on ${t >= 2 ? 'any adjacent ally' : 'you while adjacent to you'}.`]] : []),
        ...(t >= 2 ? [['Trained kit', 'Its armor has the bulwark trait, and it carries a repair toolkit.']] : []),
        ...(t >= 3 ? [['Second reaction', 'When Directed it gains one more reaction, only to Shield Block for itself.']] : []),
      ]
    },
  },
  adept: {
    name: 'Adept', hp: 4, book: ADEPT_BOOK, magic: true,
    attributes: [[0, 1, 1, 3, 2, 0], [0, 2, 1, 4, 2, 0], [0, 3, 2, 4, 3, 0], [1, 3, 3, 5, 4, 0]],
    armor: [[1, 4], [1, 4], [2, 4], [3, 4]],
    saves: { fortitude: [1, 1, 1, 2], reflex: [1, 2, 2, 3], will: [1, 2, 2, 3] }, perception: [1, 1, 2, 2],
    skills: { arcana: [1, 1, 2, 3] }, skillItems: {},
    lores: [{ key: 'lore:1', label: 'First Lore', ranks: [1, 1, 2, 3] }, { key: 'lore:2', label: 'Second Lore', ranks: [1, 1, 2, 3] }],
    strikes: [
      {
        name: 'Dagger', traits: ['agile', 'finesse', 'thrown 10 feet', 'versatile S'], die: 4, type: 'piercing', dice: tiered([1, 2, 2, 3]), extra: tiered([0, 0, 0, 0]),
        energy: tiered([0, 0, 3, 5]),
      },
      { name: 'Energy blast', traits: ['magical', 'range 60 feet'], die: 6, type: null, ranged: true, blast: true, dice: tiered([1, 2, 2, 3]), extra: tiered([0, 0, 2, 4]) },
    ],
    abilities: (t) => [
      ['Spellshaped Blast', 'Two actions: an energy blast Strike with two of fatal d8, a 120-foot range, or splash damage equal to its damage dice.'],
      ['Damage types', 'Each use of its magic deals one of its chosen types and gains that trait. A week of experimenting changes a choice.'],
      ...(t >= 1 ? [['Investigator', 'It can Investigate without using your exploration activity.']] : []),
      ...(t >= 2 ? [['Energy Deflection', 'Reaction: the adept or an ally within 10 feet gains resistance to the energy damage triggering it, equal to half your level (your whole level for one of its own types). That creature is then immune for 1 minute.']] : []),
      ...(t >= 3 ? [['Energy Wave', 'Two actions: its energy blast damage to each creature in a 15- or 30-foot cone, with a basic Reflex save. Not again for 1d6 rounds.']] : []),
    ],
  },
}

/** Adept: the third skill, and the damage types (veteran ones from the veteran tier, one at a time). */
export const MAGIC_SKILLS = ['nature', 'occultism', 'religion']
export const NOVICE_DAMAGE = ['acid', 'cold', 'electricity', 'fire', 'mental', 'poison', 'void']
export const VETERAN_DAMAGE = ['force', 'sonic', 'spirit', 'vitality']

/** What the Captain feats let you and your followers do, said on every card that has them: [feat, name, text]. */
export const NOTES = [
  [DEDICATION, 'Direct Follower', 'One action: your follower gets 2 actions (basic actions, Strikes, skill actions it qualifies for, and its own abilities). Not Directed, it gets 1 action to Stride. It has the minion trait and uses only the gear of its kit.'],
  ['experienced-follower', 'Experienced Follower', 'Not Directed, your active follower can still use 1 action to Stride or Strike; then you can’t Direct it that round.'],
  ['tactical-guidance', 'Tactical Guidance', 'Spend 2 actions to Direct your follower, and it gains an additional action.'],
  [ADDITIONAL, 'Call Follower', 'Only your active follower takes part; 1 minute switches which one that is.'],
  ['coordinated-tactics', 'Coordinated Tactics', 'You and your active follower flank any foe you are both adjacent to.'],
  [LEADER, 'Leader of All', 'A follower of another ancestry has its traits, size, Speeds, languages and senses, but not its Hit Points or attribute boosts.'],
  ['peerless-captain', 'Peerless Captain', 'With an active follower in an encounter you are quickened, to Direct Follower only.'],
]
