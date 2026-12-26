// Table state of focus and innate spells: how many focus points are spent, and how many uses of an innate spell.
//   useFocus { used }
//   useInnate { key, used }   `key` as view.sheet.innate has it
const within = (used, max) => Math.max(0, Math.min(Math.trunc(used) || 0, max))
const withCasting = (character, key, value) => ({ ...character, table: { ...character.table, casting: { ...character.table.casting, [key]: value } } })

export function useFocus(character, { used }, view) {
  const n = within(used, view.sheet.focus.pool)
  return { character: withCasting(character, 'focus', { used: n }), label: `Focus points: ${n} spent` }
}

export function useInnate(character, { key, used }, view) {
  const row = view.sheet.innate.find((r) => r.key === key)
  if (!row) throw new Error(`No innate spell "${key}"`)
  const n = within(used, row.max || 0)
  const all = { ...character.table.casting?.innate?.used, [key]: n }
  if (!n) delete all[key]
  return { character: withCasting(character, 'innate', { used: all }), label: `${row.name}: ${n} used` }
}
