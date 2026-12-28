/**
 * The table state a copy of a character is stored with: none (#694 item 10). `table` is what is stored beside the original, see
 * store/presets.js. Its play goes (HP, conditions, the engine's slots), and so do the slots the toy casters keep; the toy parts that
 * belong to the character (pets, spells, runes) stay.
 */
export function copyTable(table) {
  if (!table?.toy) return {}
  const spells = { ...JSON.parse(table.toy.spells), used: {} }
  return { toy: { ...table.toy, spells: JSON.stringify(spells) } }
}
