// #941: the condition picker's highlight, worked out from the search rather than remembered in a watcher. A
// search always highlights its first row, even when that is the row the unfiltered list already showed first
// (Clumsy), so Enter applies it; a row the user clicked under that search stays highlighted, and a search with
// no match clears it.
/** `firstId`: the Matches list's first row. `picked`: the row the user chose (`{ id, text }`), and under which search. */
export function highlight({ text, firstId, picked }) {
  if (!text) return picked?.id || null
  return picked?.text === text ? picked.id : firstId || null
}

