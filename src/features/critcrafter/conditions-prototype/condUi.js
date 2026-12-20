// PROTOTYPE (#666). Small UI helpers shared by the three variants.
import { BY_ID, resolveActive, condLabel, condColor } from './conditions.js'
import { state } from '../editor-prototype/store.js'
/** Directly applied conditions plus, for each, what it brings along (not applied on their own). */
export function shown(who) {
  const act = resolveActive(state.conds[who])
  return state.conds[who].map((c) => ({
    c, label: condLabel(c), numeric: !!(BY_ID[c.id].fx || BY_ID[c.id].implies),
    implied: act.filter((x) => x.from && x.root === c.id && !state.conds[who].some((y) => y.id === x.id)).map((x) => condLabel(x)),
    suppressedBy: act.find((x) => x.id === c.id && !x.from)?.suppressedBy || null,
  }))
}
/** Pill background: the condition's own colour, grey while another condition overrides it. */
export const condBg = (s) => (s.suppressedBy ? '#616161' : condColor(s.c))
/** A number changed by conditions: coloured like its biggest condition; outlined in the hovered condition's colour. */
export const condStyle = (row) => {
  if (!row) return {}
  const st = row.condDelta && row.condColor ? { color: row.condColor, textShadow: '0 0 1px rgba(255,255,255,.35)' } : {}
  if (state.condHover && row.condIds.has(state.condHover)) Object.assign(st, { outline: `2px solid ${condColor({ id: state.condHover })}`, outlineOffset: '2px', borderRadius: '4px' })
  return st
}
export const hover = (id) => { state.condHover = id }
