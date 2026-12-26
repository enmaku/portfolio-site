// (#668, #673) Toy automatic bonus progression until #743, and how coins and Bulk are written. Items: catalog.js; runes: runes/runeData.js.
// Prices are in copper pieces.
export const L = 0.1 // light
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
