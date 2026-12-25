// The plan's choices as the screens see them. The slot list, prerequisites and consequences live in plan/build.js.
import { state } from './state.js'
import { valAt, analysis, statusOf, candidates, whoAt, requestChange, clearPick, ackPick, changeLevel } from '../plan/build.js'
import { tally, summary } from '../plan/boosts.js'
import { choiceText } from '../plan/choiceText.js'

// Every pick goes through the change pipeline (consequences, grants, retraining).
export function setPick(sl, v) { requestChange(sl, v) }
export function clearSlot(sl) { clearPick(sl) }
export function ackSlot(sl) { ackPick(sl) }
export const setLevel = changeLevel
export function setBoosts(sl, v) { requestChange(sl, JSON.parse(JSON.stringify(v))) }

export function optionsFor(sl) { return candidates(sl) }
export function slotStatus(sl) { const st = statusOf(sl); return st === 'acked' ? 'ok' : st }
export function slotText(sl) {
  // #669: choice rows and feats with a choice inside them
  const x = choiceText(sl); if (x !== null) return x
  const v = valAt(sl, Math.max(state.level, sl.level)); return sl.kind === 'boost' ? summary(tally(sl, whoAt(sl.level), v || {}).boosts) : Array.isArray(v) ? v.join(', ') : v || ''
}
// Flagged picks, and open choices, up to the current level.
export { flagged as issues, open as todos } from '../plan/build.js'
export const STATUS_TEXT = { unmet: 'Prerequisite not met', unchecked: 'Prerequisite not checked', unsupported: 'Unsupported (kept as imported)', todo: 'Choose', shaky: 'Leans on a flagged choice', 'orphan-empty': 'No longer granted' }
export function explain(sl) {
  const a = analysis.value[sl.id]
  return (a?.problems || []).map((p) => `${p.text}: ${p.why}`).join('; ')
}
