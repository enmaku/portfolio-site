// Toy: the Level line of a toy number (a Strike, a pet's stat), under the same Proficiency without Level setting as the engine's own.
import { state } from '../state.js'
import { view } from '../session.js'

/** `rank` is the proficiency bonus (0 untrained). */
export function levelLines(L, rank) {
  if (!state.variants.pwl) return [{ label: 'Level', v: rank ? L : 0 }]
  if (rank) return [{ label: `Level ${L}`, v: L, struck: true, note: 'not added: Proficiency without level' }]
  const untrained = view.value.character.variants.untrainedPenalty ?? -2
  return untrained ? [{ label: 'Untrained (Proficiency without level)', v: untrained }] : []
}
