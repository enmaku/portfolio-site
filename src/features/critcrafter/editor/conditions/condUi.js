// #666: small UI helpers for condition pills and affected numbers.
import { BY_ID, resolveConditions, condLabel, condColor } from './conditions.js'
import { fxFor, FX } from './condFx.js'
import { state } from '../store/index.js'
/** Directly applied conditions plus, for each, what it brings along (not applied on their own). */
export function shown(who) {
  const act = resolveConditions(state.conds[who])
  return state.conds[who].map((c) => ({
    c, label: condLabel(c), numeric: !!(BY_ID[c.id].fx || BY_ID[c.id].implies),
    implied: act.filter((x) => x.from && x.root === c.id && !state.conds[who].some((y) => y.id === x.id)).map((x) => condLabel(x)),
    suppressedBy: act.find((x) => x.id === c.id && !x.from)?.suppressedBy || null,
  }))
}
/** Pill background: the condition's own colour, grey while another condition overrides it. */
export const condBg = (s) => (s.suppressedBy ? '#9e9e9e' : condColor(s.c))
/** Pill style: colour plus the chosen effects (an overridden condition stays plain grey). */
export const pillFx = (s) => (s.suppressedBy ? { pill: { background: '#9e9e9e' }, name: {} } : fxFor(FX[s.c.id] || [], condColor(s.c)))
/** A number changed by conditions: coloured like its biggest condition. No boxes or outlines (owner: they overlap text). */
export const condStyle = (row) => {
  if (!(row && row.condDelta && row.condColor)) return {}
  // The number takes the colour and chosen effects (condFx) of the condition with the biggest penalty on it.
  // CondNum cycles through them when there are several.
  return fxFor(FX[row.condTopId] || [], row.condColor).num
}
export const hover = (id) => { state.condHover = id }
