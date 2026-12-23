// PROTOTYPE (#669). What a plan row says for the choices prototype's rows, and for a feat with a choice inside it.
// null: not ours, let slotText do its usual thing.
import { state } from '../editor-prototype/store.js'
import { cx, SUBS, learnText } from './choices.js'
export function choiceText(sl) {
  if (sl.kind === 'spells' || sl.kind === 'feature') return learnText(sl.level)
  if (sl.kind === 'details') return state.ch?.details.name || ''
  if (sl.kind === 'sub') { const by = state.slots.find((s) => s.id === sl.grantedBy); return (by && state.ch?.subs[`${by.id}:${by.value}`]) || '' }
  if (sl.kind === 'feat' && sl.value && SUBS[sl.value] && cx.variant !== 'A') { const v = state.ch?.subs[`${sl.id}:${sl.value}`]; return v ? `${sl.value} (${v})` : sl.value }
  return null
}
