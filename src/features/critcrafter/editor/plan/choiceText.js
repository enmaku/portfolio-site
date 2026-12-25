// #669: what the plan's spellbook, details and sub-choice rows say.
// null: not ours, let slotText do its usual thing.
import { state } from '../store/index.js'
import { learnText } from './choices.js'
export function choiceText(sl) {
  if (sl.kind === 'spells') return learnText(sl.level)
  if (sl.kind === 'details') return state.ch?.details.name || ''
  if (sl.kind === 'sub') { const by = state.slots.find((s) => s.id === sl.grantedBy); return (by && state.ch?.subs[`${by.id}:${by.value}`]) || '' }
  return null
}
