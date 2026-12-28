// Conditions as the screens draw them: the picker's summaries, colours and rules text. The rules are the engine's (../../engine/conditions/).
import { CONDITIONS, BY_CONDITION } from '../../engine/index.js'
import { view } from '../store/session.js'
import { plainText } from '../store/plainText.js'

export { CONDITIONS, BY_CONDITION as BY_ID, conditionLabel as condLabel, setCondition, removeCondition, resolveConditions, isDamageAmount } from '../../engine/index.js'
export const COMMON = CONDITIONS.filter((c) => c.common)

/** The rules text: the bundle's Player Core entry. */
export function condText(id) {
  const c = BY_CONDITION[id]
  const entry = view.value?.book.get(c.entry)
  return (entry && plainText(entry)) || c.text || ''
}

/** One-line summary of what a condition changes, for picker previews. */
export const SUMMARY = {
  cursebound: 'What your oracular curse does',   clumsy: 'Dex checks and DCs, AC, Reflex, ranged attacks', drained: 'Con checks (Fortitude), max HP', enfeebled: 'Str checks, melee attacks and damage, Athletics',
  frightened: 'All checks and DCs', sickened: 'All checks and DCs', stupefied: 'Int, Wis, Cha checks and DCs, Will, spells',
  'off-guard': '−2 AC', prone: 'Off-guard, −2 attacks', fatigued: '−1 AC and saves', fascinated: '−2 Perception and skills', blinded: '−4 Perception',
  deafened: '−2 initiative', unconscious: '−4 AC, Perception, Reflex; blinded, off-guard', encumbered: 'Clumsy 1, −10 ft Speed',
  grabbed: 'Off-guard, immobilized', restrained: 'Off-guard, immobilized', paralyzed: 'Off-guard, can\'t act', confused: 'Off-guard, attacks wildly',
  dying: 'Unconscious; dies at 4 − doomed', wounded: 'Adds to dying', doomed: 'Lowers the dying limit', persistent: 'Damage each turn, DC 15 flat check',
  friendly: 'Attitude', helpful: 'Attitude', hostile: 'Attitude', indifferent: 'Attitude', unfriendly: 'Attitude', unnoticed: 'Undetected; nobody knows you are there',
}

export { COND_COLOR, DAMAGE_COLOR, condColor, onColor } from './colors.js'
