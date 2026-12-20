// PROTOTYPE (#666). Small UI helpers shared by the three variants.
import { BY_ID, resolveActive, condLabel, condColor, onColor } from './conditions.js'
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
export const condFg = (s) => onColor(condBg(s))
/** A number changed by conditions: coloured like its biggest condition. No boxes or outlines (owner: they overlap text). */
export const strokeStyle = (color, w = 2) => ({ WebkitTextStroke: `${w}px ${color}`, paintOrder: 'stroke fill' })
/** Condition-coloured text with a white outline (?nums=white). */
export const whiteStrokeStyle = (color, w = 2) => ({ color, WebkitTextStroke: `${w}px #fff`, paintOrder: 'stroke fill' })
export const condStyle = (row) => {
  if (!(row && row.condDelta && row.condColor)) return {}
  // ?nums=stroke: normal text with an outline in the condition colour, instead of coloured text.
  if (state.numStyle === 'white') return whiteStrokeStyle(row.condColor)
  return state.numStyle === 'stroke' ? strokeStyle(row.condColor) : { color: row.condColor }
}
export const hover = (id) => { state.condHover = id }
