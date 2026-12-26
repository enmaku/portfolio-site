// (#668, #673) Toy runes and automatic bonus progression until #735, and how coins and Bulk are written. Items: catalog.js.
// Prices are in copper pieces.
export const L = 0.1 // light
const gp = (x) => Math.round(x * 100)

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
      { name: 'Shadow', lvl: 5, price: gp(55), fx: '+1 item bonus to Stealth.', bonus: { stat: 'skill:stealth', v: 1 } },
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
