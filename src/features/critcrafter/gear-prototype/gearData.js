// PROTOTYPE, THROWAWAY (#668 gear and inventory). An item catalogue the size of the real one (a few thousand entries)
// so the picker's search and filters can be judged. A few dozen entries are hand-written toy versions of real item names;
// everything else is GENERATED filler. Prices, levels, Bulk and effects are illustrative, not verified PF2e content.

// Prices are in copper pieces. Bulk: a number, 0.1 for light (L), 0 for negligible.
export const L = 0.1
let n = 0
const I = (name, cat, lvl, price, bulk, extra = {}) => ({ id: 'i' + n++, name, cat, lvl, price, bulk, traits: [], rarity: 'common', fx: '', src: 'PC1', ...extra })
const gp = (x) => Math.round(x * 100)
const W = (die, type, traits, x = {}) => ({ weapon: { die, type, traits, hands: 1, melee: true, ...x } })

const CORE = [
  // Weapons
  I('Staff', 'Weapons', 0, 0, 1, { kind: 'weapon', ...W('d4', 'B', ['two-hand d8'], { versatileGrip: true }), fx: 'A long wooden staff. Simple melee weapon.' }),
  I('Dagger', 'Weapons', 0, gp(0.2), L, { kind: 'weapon', ...W('d4', 'P', ['agile', 'finesse', 'thrown 10 ft', 'versatile S'], { finesse: true }), fx: 'Simple melee weapon.' }),
  I('Light crossbow', 'Weapons', 0, gp(3), 1, { kind: 'weapon', ...W('d8', 'P', ['range 120 ft', 'reload 1'], { hands: 2, melee: false }), fx: 'Simple ranged weapon.' }),
  I('Longsword', 'Weapons', 0, gp(1), 1, { kind: 'weapon', ...W('d8', 'S', ['versatile P']), fx: 'Martial melee weapon.' }),
  I('Shortbow', 'Weapons', 0, gp(3), 1, { kind: 'weapon', ...W('d6', 'P', ['deadly d10', 'range 60 ft'], { hands: 2, melee: false }), fx: 'Martial ranged weapon.' }),
  I('Rapier', 'Weapons', 0, gp(2), 1, { kind: 'weapon', ...W('d6', 'P', ['deadly d8', 'disarm', 'finesse'], { finesse: true }), fx: 'Martial melee weapon.' }),
  I('Greataxe', 'Weapons', 0, gp(2), 2, { kind: 'weapon', ...W('d12', 'S', ['sweep'], { hands: 2 }), fx: 'Martial melee weapon.' }),
  I('Spear', 'Weapons', 0, gp(0.1), 1, { kind: 'weapon', ...W('d6', 'P', ['thrown 20 ft']), fx: 'Simple melee weapon.' }),
  // Armor
  I("Explorer's clothing", 'Armor', 0, gp(0.1), L, { kind: 'armor', armor: { ac: 0, dexCap: 5, cat: 'unarmored' }, fx: 'Plain clothing. Takes armor runes.' }),
  I('Leather armor', 'Armor', 0, gp(2), 1, { kind: 'armor', armor: { ac: 1, dexCap: 4, cat: 'light' }, fx: 'Light armor.' }),
  I('Studded leather armor', 'Armor', 0, gp(3), 1, { kind: 'armor', armor: { ac: 2, dexCap: 3, cat: 'light' }, fx: 'Light armor.' }),
  I('Chain shirt', 'Armor', 0, gp(5), 1, { kind: 'armor', armor: { ac: 2, dexCap: 3, cat: 'light' }, traits: ['noisy'], fx: 'Light armor.' }),
  I('Breastplate', 'Armor', 0, gp(8), 2, { kind: 'armor', armor: { ac: 4, dexCap: 1, cat: 'medium' }, fx: 'Medium armor.' }),
  I('Full plate', 'Armor', 2, gp(30), 4, { kind: 'armor', armor: { ac: 6, dexCap: 0, cat: 'heavy' }, traits: ['bulwark'], fx: 'Heavy armor.' }),
  // Shields
  I('Steel shield', 'Shields', 0, gp(2), 1, { kind: 'shield', shield: { ac: 2, hardness: 5, hp: 20, bt: 10 }, fx: 'A sturdy steel shield.' }),
  I('Wooden shield', 'Shields', 0, gp(1), 1, { kind: 'shield', shield: { ac: 2, hardness: 3, hp: 12, bt: 6 }, fx: 'A simple wooden shield.' }),
  I('Buckler', 'Shields', 0, gp(1), L, { kind: 'shield', shield: { ac: 1, hardness: 3, hp: 6, bt: 3, buckler: true }, fx: 'Strapped to the forearm; the hand stays free until you raise it.' }),
  // Containers
  I('Backpack', 'Adventuring gear', 0, gp(0.1), L, { kind: 'container', container: { cap: 4, wornIgnores: 2 }, fx: 'Holds up to 4 Bulk. While you wear it, the first 2 Bulk inside do not count.' }),
  I('Belt pouch', 'Adventuring gear', 0, gp(0.04), 0, { kind: 'container', container: { cap: 0.4 }, fx: 'Holds up to 4 light items.' }),
  I('Sack', 'Adventuring gear', 0, gp(0.01), L, { kind: 'container', container: { cap: 2 }, fx: 'Holds up to 2 Bulk.' }),
  I('Spacious pouch (type I)', 'Worn items', 4, gp(75), 1, { kind: 'container', container: { cap: 25, extradimensional: true }, traits: ['extradimensional', 'magical'], fx: 'Holds up to 25 Bulk; what is inside does not count toward your Bulk.' }),
  // Adventuring gear
  // #673: a runestone holds one rune for transfer; the stone is destroyed when the rune leaves it.
  I('Runestone', 'Adventuring gear', 1, gp(3), L, { kind: 'runestone', traits: ['magical'], fx: 'Holds one rune. Transferring a rune out of a runestone costs nothing; the stone is destroyed.' }),
  I('Spellbook (blank)', 'Adventuring gear', 0, gp(1), L, { fx: 'Holds up to 100 spells.' }),
  I('Bedroll', 'Adventuring gear', 0, gp(0.02), L),
  I('Rations (1 week)', 'Adventuring gear', 0, gp(0.4), 1, { fx: 'A week of trail rations.' }),
  I('Rope (50 ft)', 'Adventuring gear', 0, gp(0.5), L),
  I('Torch', 'Adventuring gear', 0, gp(0.01), L, { stack: true }),
  I('Waterskin', 'Adventuring gear', 0, gp(0.05), L),
  I('Writing set', 'Adventuring gear', 0, gp(1), L),
  I("Healer's toolkit", 'Adventuring gear', 0, gp(5), 1, { fx: 'Needed to Treat Wounds.' }),
  I("Thieves' toolkit", 'Adventuring gear', 0, gp(3), L),
  I("Climbing kit", 'Adventuring gear', 0, gp(0.5), 1),
  I('Tent (pup)', 'Adventuring gear', 0, gp(0.8), L),
  I('Caltrops', 'Adventuring gear', 0, gp(0.3), L),
  // Consumables
  I('Minor healing potion', 'Consumables', 1, gp(4), L, { stack: true, traits: ['consumable', 'healing', 'potion'], fx: 'Restores 1d8 HP.' }),
  I('Lesser healing potion', 'Consumables', 3, gp(12), L, { stack: true, traits: ['consumable', 'healing', 'potion'], fx: 'Restores 2d8+5 HP.' }),
  I('Moderate healing potion', 'Consumables', 6, gp(50), L, { stack: true, traits: ['consumable', 'healing', 'potion'], fx: 'Restores 3d8+10 HP.' }),
  I('Scroll of Fireball', 'Consumables', 5, gp(30), L, { stack: true, traits: ['consumable', 'scroll'], fx: 'Cast Fireball (rank 3) once.' }),
  I('Scroll of Mirror Image', 'Consumables', 3, gp(12), L, { stack: true, traits: ['consumable', 'scroll'], fx: 'Cast Mirror Image (rank 2) once.' }),
  I("Alchemist's fire (lesser)", 'Consumables', 1, gp(3), L, { stack: true, traits: ['alchemical', 'bomb', 'consumable'] }),
  I('Antidote (lesser)', 'Consumables', 1, gp(3), L, { stack: true, traits: ['alchemical', 'consumable', 'elixir'] }),
  I('Smokestick (lesser)', 'Consumables', 1, gp(3), L, { stack: true, traits: ['alchemical', 'consumable'] }),
  // Worn and held magic items
  I('Ring of minor arcana', 'Worn items', 4, gp(90), 0, { invested: true, traits: ['invested', 'magical'], usage: 'worn ring', fx: 'Once a day, cast a cantrip you know as a free action (toy).' }),
  I('Bracers of missile deflection', 'Worn items', 3, gp(52), L, { invested: true, traits: ['invested', 'magical'], usage: 'worn bracers', fx: 'Reaction: +2 AC against a ranged attack.' }),
  I('Cloak of elvenkind', 'Worn items', 7, gp(360), L, { invested: true, traits: ['invested', 'magical'], usage: 'worn cloak', fx: '+1 item bonus to Stealth.', bonus: { stat: 'sk:Stealth', v: 1 } }),
  I('Hat of the magi', 'Worn items', 3, gp(50), 0, { invested: true, traits: ['invested', 'magical'], usage: 'worn headwear', fx: '+1 item bonus to Arcana.', bonus: { stat: 'sk:Arcana', v: 1 } }),
  I('Doubling rings', 'Worn items', 3, gp(50), 0, { invested: true, traits: ['invested', 'magical'], usage: 'worn rings', fx: 'Runes on the weapon in the gold ring apply to the iron ring\'s weapon.' }),
  I('Wayfinder', 'Worn items', 2, gp(28), L, { invested: true, traits: ['invested', 'magical'], usage: 'held or worn', fx: 'A compass that can hold an aeon stone.' }),
  I('Sturdy satchel', 'Worn items', 1, gp(10), L, { kind: 'container', container: { cap: 4, wornIgnores: 2 }, traits: ['magical'], fx: 'A tough backpack.' }),
  // Staves and wands (spellcasting items)
  I('Staff of fire', 'Staves and wands', 3, gp(60), 1, { kind: 'staff', ...W('d4', 'B', ['two-hand d8'], { versatileGrip: true }), traits: ['fire', 'magical', 'staff'], fx: 'Prepare it each day for charges equal to your highest spell rank.', staff: { tradition: 'arcane', spells: [{ n: 'Produce Flame', r: 0 }, { n: 'Burning Hands', r: 1 }] } }),
  I('Staff of illusion', 'Staves and wands', 6, gp(230), 1, { kind: 'staff', ...W('d4', 'B', ['two-hand d8'], { versatileGrip: true }), traits: ['illusion', 'magical', 'staff'], fx: 'Charges equal to your highest spell rank.', staff: { tradition: 'arcane', spells: [{ n: 'Ghost Sound', r: 0 }, { n: 'Mirror Image', r: 2 }, { n: 'Invisibility', r: 2 }] } }),
  I('Wand of Magic Missile (rank 1)', 'Staves and wands', 3, gp(60), L, { kind: 'wand', traits: ['magical', 'wand'], fx: 'Cast Magic Missile once a day; overcharge at risk.', wand: { tradition: 'arcane', spells: [{ n: 'Magic Missile', r: 1 }] } }),
  I('Wand of Web (rank 2)', 'Staves and wands', 5, gp(160), L, { kind: 'wand', traits: ['magical', 'wand'], fx: 'Cast Web once a day.', wand: { tradition: 'arcane', spells: [{ n: 'Web', r: 2 }] } }),
  I('Wand of Fear (occult, rank 1)', 'Staves and wands', 3, gp(60), L, { kind: 'wand', traits: ['magical', 'wand'], fx: 'Cast Fear once a day (toy: an occult wand).', wand: { tradition: 'occult', spells: [{ n: 'Fear', r: 1 }] } }),
  I('Wand of Heal (rank 1)', 'Staves and wands', 3, gp(60), L, { kind: 'wand', traits: ['magical', 'wand'], fx: 'Cast Heal once a day.', wand: { tradition: 'divine', spells: [{ n: 'Heal', r: 1 }] } }),
  // Higher-level magic weapons and armor (prices are base + runes in the real game; flat toy prices here)
  I('Holy avenger', 'Weapons', 14, gp(4500), 1, { kind: 'weapon', ...W('d8', 'S', ['versatile P']), rarity: 'uncommon', traits: ['holy', 'magical'], specific: true, fx: 'A specific magic longsword (toy).' }),
  I('Elven chain', 'Armor', 13, gp(2500), 1, { kind: 'armor', armor: { ac: 2, dexCap: 3, cat: 'light' }, rarity: 'uncommon', traits: ['magical'], specific: true, fx: 'Specific magic armor (toy).' }),
]

// Generated filler so the catalogue is about as big as the real one. Fake names, made-up numbers.
const ADJ = ['Gleaming', 'Brass', 'Smoky', 'Tidewater', 'Ashen', 'Verdant', 'Iron', 'Hollow', 'Lucky', 'Wailing', 'Copper', 'Frosted', 'Gilded', 'Rusted', 'Sunlit', 'Grim', 'Woven', 'Starlit', 'Thorned', 'Silent']
const NOUN = { 'Adventuring gear': ['Lantern', 'Kit', 'Satchel', 'Compass', 'Spyglass', 'Chalk', 'Ladder', 'Bell', 'Net', 'Lens'],
  Consumables: ['Elixir', 'Oil', 'Talisman', 'Draught', 'Snare', 'Bomb', 'Tonic', 'Ammunition', 'Scroll', 'Salve'],
  'Worn items': ['Circlet', 'Boots', 'Gloves', 'Amulet', 'Belt', 'Mask', 'Brooch', 'Sash', 'Anklet', 'Goggles'],
  'Held items': ['Orb', 'Horn', 'Figurine', 'Bottle', 'Lamp', 'Rod', 'Mirror', 'Censer', 'Key', 'Hourglass'],
  Weapons: ['Blade', 'Hammer', 'Bow', 'Glaive', 'Flail', 'Sling', 'Pick', 'Trident', 'Sickle', 'Whip'],
  Armor: ['Hauberk', 'Brigandine', 'Coat', 'Plate', 'Scale', 'Mail', 'Jerkin', 'Harness', 'Vest', 'Cuirass'],
  Shields: ['Targe', 'Pavise', 'Kite shield', 'Tower shield', 'Round shield'],
  'Staves and wands': ['Wand', 'Staff'] }
const SUF = ['', ' (lesser)', ' (moderate)', ' (greater)', ' (major)', ' of the Deep', ' of Echoes', ' of Warding']
const FILL = []
let k = 0
for (const [cat, nouns] of Object.entries(NOUN)) {
  for (const a of ADJ) for (const no of nouns) for (const s of SUF) {
    if (k++ % 3) continue
    const lvl = (k * 7) % 21
    const name = `${a} ${no.toLowerCase()}${s}`.replace(/^./, (c) => c.toUpperCase())
    const kind = cat === 'Weapons' ? 'weapon' : cat === 'Armor' ? 'armor' : cat === 'Shields' ? 'shield' : cat === 'Staves and wands' ? (no === 'Staff' ? 'staff' : 'wand') : undefined
    FILL.push(I(name, cat, lvl, gp(Math.round(5 * Math.pow(1.5, lvl))), [L, 0, 1, L, 2][k % 5], {
      kind, generated: true, rarity: k % 11 === 0 ? 'uncommon' : k % 29 === 0 ? 'rare' : 'common',
      stack: cat === 'Consumables', invested: cat === 'Worn items' && k % 2 === 0, traits: [cat === 'Consumables' ? 'consumable' : 'magical'],
      fx: 'Generated filler entry.',
      ...(kind === 'weapon' ? W('d6', 'S', []) : {}), ...(kind === 'armor' ? { armor: { ac: 2, dexCap: 3, cat: 'light' } } : {}), ...(kind === 'shield' ? { shield: { ac: 2, hardness: 5, hp: 20, bt: 10 } } : {}),
      ...(kind === 'staff' ? { staff: { tradition: 'arcane', spells: [{ n: 'Light', r: 0 }] } } : {}), ...(kind === 'wand' ? { wand: { tradition: 'arcane', spells: [{ n: 'Fear', r: 1 }] } } : {}),
    }))
  }
}
export const CATALOG = [...CORE, ...FILL]
export const CATS = ['Weapons', 'Armor', 'Shields', 'Worn items', 'Held items', 'Consumables', 'Staves and wands', 'Adventuring gear']
export const ITEM = Object.fromEntries(CATALOG.map((x) => [x.id, x]))
export const ITEM_BY_NAME = Object.fromEntries(CATALOG.map((x) => [x.name, x]))

// Runes. Fundamental: potency (+1 to +3 item bonus, also property rune slots) and striking / resilient. Property runes fill
// the slots potency gives. Toy prices and levels.
export const RUNES = {
  weapon: {
    pot: [null, { name: '+1 weapon potency', lvl: 2, price: gp(35) }, { name: '+2 weapon potency', lvl: 10, price: gp(935) }, { name: '+3 weapon potency', lvl: 16, price: gp(8935) }],
    str: [null, { name: 'Striking', lvl: 4, price: gp(65), dice: 2 }, { name: 'Greater striking', lvl: 12, price: gp(1065), dice: 3 }, { name: 'Major striking', lvl: 19, price: gp(31065), dice: 4 }],
    props: [
      { name: 'Returning', lvl: 3, price: gp(55), usage: 'thrown', fx: 'A thrown weapon flies back to your hand.' },
      { name: 'Ghost touch', lvl: 4, price: gp(75), fx: 'Strikes incorporeal creatures more easily.' },
      { name: 'Shifting', lvl: 6, price: gp(225), usage: 'melee', fx: 'Change the weapon into another of the same hands.' },
      { name: 'Flaming', lvl: 8, price: gp(500), fx: '+1d6 fire damage.', dmg: '1d6 fire' },
      { name: 'Frost', lvl: 8, price: gp(500), fx: '+1d6 cold damage.', dmg: '1d6 cold' },
      { name: 'Shock', lvl: 8, price: gp(500), fx: '+1d6 electricity damage.', dmg: '1d6 electricity' },
      { name: 'Corrosive', lvl: 8, price: gp(500), fx: '+1d6 acid damage.', dmg: '1d6 acid' },
      { name: 'Thundering', lvl: 8, price: gp(500), fx: '+1d6 sonic damage.', dmg: '1d6 sonic' },
      { name: 'Vitalizing', lvl: 8, price: gp(500), fx: '+1d6 vitality damage to undead.', dmg: '1d6 vitality' },
      { name: 'Keen', lvl: 13, price: gp(3000), rarity: 'uncommon', usage: 'piercing or slashing melee', fx: 'Crits on a 19 when that would hit.' },
      { name: 'Greater flaming', lvl: 15, price: gp(6500), base: 'Flaming', fx: '+1d6 fire damage; on a crit, persistent fire 1d10.', dmg: '1d6 fire' },
    ],
  },
  armor: {
    pot: [null, { name: '+1 armor potency', lvl: 5, price: gp(160) }, { name: '+2 armor potency', lvl: 11, price: gp(1060) }, { name: '+3 armor potency', lvl: 18, price: gp(20560) }],
    str: [null, { name: 'Resilient', lvl: 8, price: gp(340), save: 1 }, { name: 'Greater resilient', lvl: 14, price: gp(3440), save: 2 }, { name: 'Major resilient', lvl: 20, price: gp(49440), save: 3 }],
    props: [
      { name: 'Slick', lvl: 5, price: gp(45), usage: 'light, medium or heavy armor', fx: '+1 item bonus to Escape and to Reflex against grabs (toy).' },
      { name: 'Shadow', lvl: 5, price: gp(55), fx: '+1 item bonus to Stealth.', bonus: { stat: 'sk:Stealth', v: 1 } },
      { name: 'Glamered', lvl: 5, price: gp(140), fx: 'The armor can look like ordinary clothing.' },
      { name: 'Energy-resistant', lvl: 8, price: gp(420), energy: true, resist: 5, fx: 'Resistance 5 to one energy type, chosen when etched. Several can be etched, each to a different type.' },
      { name: 'Invisibility', lvl: 8, price: gp(500), fx: 'Once a day, become invisible.' },
      { name: 'Greater energy-resistant', lvl: 12, price: gp(1650), energy: true, resist: 10, base: 'Energy-resistant', fx: 'Resistance 10 to one energy type.' },
    ],
  },
}
// #673 shields take only a reinforcing rune (GM Core p. 224). Toy subset of the real table: hardness and HP added, with caps.
RUNES.shield = {
  reinf: [null,
    { name: 'Minor reinforcing', lvl: 4, price: gp(75), hard: 3, hp: 44, maxHard: 8, maxHp: 64 },
    { name: 'Lesser reinforcing', lvl: 7, price: gp(300), hard: 3, hp: 52, maxHard: 10, maxHp: 80 },
    { name: 'Moderate reinforcing', lvl: 10, price: gp(900), hard: 3, hp: 64, maxHard: 13, maxHp: 104 },
    { name: 'Greater reinforcing', lvl: 13, price: gp(2500), hard: 5, hp: 80, maxHard: 15, maxHp: 120 }],
  props: [],
}
export const ENERGY = ['acid', 'cold', 'electricity', 'fire', 'sonic']
export const STR_KEY = { weapon: 'Striking', armor: 'Resilient' }

// GM Core variant rule: automatic bonus progression. Toy table, the shape matters: the bonuses come from level and the
// fundamental runes stop existing (property runes stay, and their slots follow attack / defense potency).
export const ABP = [
  { lvl: 2, what: 'Attack potency +1', key: 'atk', v: 1 },
  { lvl: 3, what: 'Skill potency +1 (one skill)', key: 'skill', v: 1 },
  { lvl: 4, what: 'Devastating attacks (two dice)', key: 'dice', v: 2 },
  { lvl: 5, what: 'Defense potency +1', key: 'def', v: 1 },
  { lvl: 7, what: 'Perception potency +1', key: 'perc', v: 1 },
  { lvl: 8, what: 'Saving throw potency +1', key: 'save', v: 1 },
  { lvl: 10, what: 'Attack potency +2', key: 'atk', v: 2 },
  { lvl: 11, what: 'Defense potency +2', key: 'def', v: 2 },
  { lvl: 12, what: 'Devastating attacks (three dice)', key: 'dice', v: 3 },
  { lvl: 14, what: 'Saving throw potency +2', key: 'save', v: 2 },
  { lvl: 16, what: 'Attack potency +3', key: 'atk', v: 3 },
  { lvl: 18, what: 'Defense potency +3', key: 'def', v: 3 },
  { lvl: 19, what: 'Devastating attacks (four dice)', key: 'dice', v: 4 },
  { lvl: 20, what: 'Saving throw potency +3', key: 'save', v: 3 },
]
export function abpAt(level) {
  const out = { atk: 0, dice: 1, def: 0, save: 0, perc: 0, skill: 0 }
  for (const r of ABP) if (r.lvl <= level) out[r.key] = r.v
  return out
}

export function money(cp) {
  if (cp < 0) return '−' + money(-cp)
  const g = Math.floor(cp / 100); const s = Math.floor((cp % 100) / 10); const c = cp % 10
  return [g && `${g.toLocaleString()} gp`, s && `${s} sp`, c && `${c} cp`].filter(Boolean).join(' ') || '0 gp'
}
export const bulkText = (b) => String(Math.round(b * 10) / 10)
// Full wording for the tooltip: the book's notation spelled out, so the decimal never needs decoding.
export const bulkTip = (b) => {
  const t = Math.round(b * 10), whole = Math.floor(t / 10), lights = t % 10
  if (t === 0) return 'Negligible: doesn\'t count toward Bulk.'
  const parts = [whole ? `${whole} Bulk` : '', lights ? `${lights} light item${lights > 1 ? 's' : ''}` : ''].filter(Boolean).join(' and ')
  return `${bulkText(b)} Bulk: ${parts}${lights ? ' (a light item is 0.1 Bulk; ten of them make 1 Bulk)' : ''}.`
}
