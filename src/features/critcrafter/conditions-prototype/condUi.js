// PROTOTYPE (#666). Small UI helpers shared by the three variants.
import { BY_ID, resolveActive, condLabel } from './conditions.js'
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
export const chipColor = (s) => (s.suppressedBy ? 'grey-8' : s.numeric ? 'deep-orange-10' : 'blue-grey-8')
export const hover = (id) => { state.condHover = id }
