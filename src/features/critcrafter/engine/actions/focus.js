// Table state of focus and innate spells: how many focus points are spent, and how many uses of an innate spell.
//   useFocus { used }
//   useInnate { key, used }   `key` as view.sheet.innate has it
import { within, changeCasting } from './casting.js'

export function useFocus(character, { used }, view) {
  const n = within(used, view.sheet.focus.pool)
  return { character: changeCasting(character, 'focus', () => ({ used: n })), label: `Focus points: ${n} spent` }
}

export function useInnate(character, { key, used }, view) {
  const row = view.sheet.innate.find((r) => r.key === key)
  if (!row) throw new Error(`No innate spell "${key}"`)
  const n = within(used, row.max || 0)
  const all = { ...character.table.casting?.innate?.used, [key]: n }
  if (!n) delete all[key]
  return { character: changeCasting(character, 'innate', () => ({ used: all })), label: `${row.name}: ${n} used` }
}
