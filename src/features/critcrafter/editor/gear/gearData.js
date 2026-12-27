// (#668, #673) How coins and Bulk are written. Items: catalog.js; runes: runes/runeData.js.
// Prices are in copper pieces.
export const L = 0.1 // light
export function money(cp) {
  if (cp < 0) return '−' + money(-cp)
  const g = Math.floor(cp / 100); const s = Math.floor((cp % 100) / 10); const c = cp % 10
  return [g && `${g.toLocaleString()} gp`, s && `${s} sp`, c && `${c} cp`].filter(Boolean).join(' ') || '0 gp'
}
export const bulkText = (b) => String(Math.round(b * 10) / 10)
// #886: the Gear tab's one line of words: what is carried, where Encumbered starts and the maximum, then the state once reached.
export const bulkWords = ({ total, enc, max, encumbered, overMax }) =>
  `${bulkText(total)} Bulk carried · encumbered over ${enc} · maximum ${max}` +
  (overMax ? " · over your maximum: you can't carry this much" : encumbered ? ' · encumbered' : '')
// #887: the tooltip's Encumbered line. Over the limit the engine has Encumbered on the condition strip, but the player can take it
// off by hand, so the strip is named only while the condition is really there; the rules explanation stays either way.
export const encumberedNoteText = ({ overMax, encumbered, onStrip }) =>
  overMax ? "Over your maximum: you can't carry this much."
    : !encumbered ? ''
      : onStrip ? 'Encumbered: clumsy 1 and −10 ft Speed (on your condition strip).'
        : "Encumbered: clumsy 1 and −10 ft Speed. You removed it from your condition strip, so it isn't applied."
// Full wording for the tooltip: the book's notation spelled out, so the decimal never needs decoding.
export const bulkTip = (b) => {
  const t = Math.round(b * 10), whole = Math.floor(t / 10), lights = t % 10
  if (t === 0) return 'Negligible: doesn\'t count toward Bulk.'
  const parts = [whole ? `${whole} Bulk` : '', lights ? `${lights} light item${lights > 1 ? 's' : ''}` : ''].filter(Boolean).join(' and ')
  return `${bulkText(b)} Bulk: ${parts}${lights ? ' (a light item is 0.1 Bulk; ten of them make 1 Bulk)' : ''}.`
}
