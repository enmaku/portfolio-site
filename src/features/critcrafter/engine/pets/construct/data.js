// What the rules say about construct companions beyond the prototype itself (functions/critcrafter/data/pets/construct.json).
// Guns & Gears, "Construct Companions" (pg. 32-33) and "Construct Innovation" (pg. 17); the advancement numbers are those the
// sheet function applies (docs/critcrafter/fixtures/pet-goldens.md, section 4). Summaries are our own words.

/** Entries that give one. One construct however many give it: the innovation first, which alone takes modifications. */
export const INNOVATION = 'classFeature:construct-innovation'
export const GRANTS = [INNOVATION, 'feat:prototype-companion']
/** The advancement each feat gives: 1 advanced, 2 incredible, 3 paragon. */
export const TIERS = { 'feat:advanced-construct-companion': 1, 'feat:incredible-construct-companion': 2, 'feat:paragon-companion': 3 }
export const AGES = ['Prototype', 'Advanced', 'Incredible', 'Paragon']

/** Immunities (Construct Companions, "Immunities"). `IMMUNE_CONDITIONS`: those the editor applies as conditions. */
export const IMMUNITIES = ['bleed', 'death effects', 'disease', 'doomed', 'drained', 'fatigued', 'healing', 'nonlethal attacks', 'paralyzed', 'poison', 'sickened', 'unconscious', 'vitality', 'void']
export const IMMUNE_CONDITIONS = ['doomed', 'drained', 'fatigued', 'paralyzed', 'sickened', 'unconscious', 'persistent:bleed', 'persistent:poison']

/**
 * Construct modifications by slug. `grade`: 1 initial, 2 breakthrough, 3 revolutionary. `needs`: the modification it builds on.
 * `once` groups the two ways of taking one.
 */
const launcher = (type) => ({ name: `Projectile Launcher (${type})`, grade: 1, once: 'projectile-launcher', launcher: type, text: `A ranged unarmed attack: 1d4 ${type}, propulsive, range increment 30 feet.` })
export const MODIFICATIONS = {
  'accelerated-mobility': { name: 'Accelerated Mobility', grade: 1, text: 'Its Speed is 40 feet.' },
  'amphibious-construction': { name: 'Amphibious Construction', grade: 1, text: 'A swim Speed of 25 feet.' },
  'increased-size': { name: 'Increased Size', grade: 1, text: 'It is Large. Once it can grow Large by advancing, you can switch this for another initial modification.' },
  'manual-dexterity': { name: 'Manual Dexterity', grade: 1, text: 'Hands or the like: up to two limbs can perform manipulate actions. It still can’t wield or activate items.' },
  'projectile-launcher': launcher('bludgeoning'),
  'projectile-launcher-piercing': launcher('piercing'),
  'sensory-array': { name: 'Sensory Array', grade: 1, text: 'Low-light vision, darkvision and imprecise tremorsense 30 feet.' },
  'wonder-gears': { name: 'Wonder Gears', grade: 1, text: 'Trained in Intimidation, Stealth and Survival (expert if advanced).' },
  'advanced-weaponry': { name: 'Advanced Weaponry', grade: 2, text: 'One of its unarmed attacks gains an initial weapon modification.' },
  'antimagic-construction': { name: 'Antimagic Construction', grade: 2, text: '+2 circumstance bonus to saving throws and AC against spells.' },
  'climbing-limbs': { name: 'Climbing Limbs', grade: 2, text: 'A climb Speed equal to half its land Speed.' },
  'durable-construction': { name: 'Durable Construction', grade: 2, text: 'Maximum HP increases by its level.' },
  'marvelous-gears': { name: 'Marvelous Gears', grade: 2, needs: 'wonder-gears', text: 'Expert in Intimidation, Stealth and Survival, or master where it was already expert. With Revolutionary Innovation: master, or legendary.' },
  'turret-configuration': { name: 'Turret Configuration', grade: 2, needs: 'projectile-launcher', text: 'One action to become a turret: immobilized, its launcher deals 1d6 with a 60-foot range increment.' },
  'flight-chassis': { name: 'Flight Chassis', grade: 3, text: 'A fly Speed of 25 feet.' },
  'miracle-gears': { name: 'Miracle Gears', grade: 3, needs: 'marvelous-gears', text: 'Intelligence +2, one of your languages, and legendary in two Intelligence- or Charisma-based skills.' },
  'resistant-coating': { name: 'Resistant Coating', grade: 3, text: 'Resistance 5 to all damage (except adamantine).' },
  'runic-keystone': { name: 'Runic Keystone', grade: 3, text: 'It can hold one property rune.' },
  'wall-configuration': { name: 'Wall Configuration', grade: 3, text: 'Two actions to become a wall up to 10 feet tall and 30 feet long: no actions, off-guard and –2 status to AC.' },
}
export const GRADES = ['Initial', 'Breakthrough', 'Revolutionary']

/** Skills Miracle Gears can make legendary (Intelligence- or Charisma-based). */
export const MIRACLE_SKILLS = ['arcana', 'crafting', 'deception', 'diplomacy', 'intimidation', 'occultism', 'performance', 'society']
export const MIRACLE_COUNT = 2
export const GEAR_SKILLS = ['intimidation', 'stealth', 'survival']

/** Said on the card when it is held: feats and features that do something a number doesn't show. */
export const NOTES = {
  'classFeature:construct-innovation': ['Construct innovation', 'You can spend 2 actions to Command it, giving it 3 actions. It gains your Overdrive benefits, and its fire damage on a critical failure.'],
  'classFeature:explode': ['Explode', 'You can detonate your innovation.'],
  'feat:advanced-construct-companion': ['Advanced', 'It can Stride or Strike with 1 action on your turn without being Commanded.'],
  'feat:collapse-construct': ['Collapse Construct', 'It folds into a compact form to be carried or dragged (Bulk 2, 4 or 8 by size).'],
  'feat:construct-shell': ['Construct Shell', 'Lesser cover while you ride it, and you can leave yourself out of its emanations.'],
  'feat:no-no-i-created-you': ['No! No! I Created You!', 'Reaction: try to counteract an effect that would confuse or control it.'],
  'feat:clockwork-celerity': ['Clockwork Celerity', 'Your extra action can Command it.'],
  'feat:lock-on': ['Lock On', 'It gains a circumstance bonus to attacks against your designated enemy.'],
  'feat:persistent-boost': ['Persistent Boost', 'Its boosted Strikes also deal 1d8 persistent damage of the boost’s type.'],
  'feat:engine-of-destruction': ['Engine of Destruction', 'It Strides, then Strikes each foe within 30 feet.'],
  'feat:full-automation': ['Full Automation', 'Your extra action can Command it.'],
}
/** Always on the card. */
export const RULES = [
  ['Repair only', 'Effects that heal living creatures don’t restore its HP, and a night’s rest gives none back: Repair it.'],
  ['Broken', 'At 0 HP it is broken. The dying rules decide whether it is destroyed; stabilize it with Administer First Aid using Crafting. Broken this way more than twice in 10 minutes, it is destroyed.'],
]
