/**
 * The table state a copy of a character is stored with: none (#694 item 10). `table` is what is stored beside the original, see
 * store/presets.js. Its play goes, and so do the conditions and spent slots that are still kept as toy state; the toy parts that
 * belong to the character (pets, spells, runes) stay.
 */
export function copyTable(table) {
  if (!table?.toy) return {}
  const state = JSON.parse(table.toy.state)
  state.c = Object.fromEntries(Object.keys(state.c).map((who) => [who, []]))
  const spells = { ...JSON.parse(table.toy.spells), used: {} }
  return { toy: { ...table.toy, state: JSON.stringify(state), spells: JSON.stringify(spells) } }
}
