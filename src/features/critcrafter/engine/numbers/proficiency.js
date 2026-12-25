// A proficiency bonus as Breakdown lines: 2, 4, 6 or 8 for the rank and the level on top (Player Core, "Proficiency").
// Proficiency without Level leaves the level out and gives untrained -2 (GM Core, "Proficiency Without Level").
import { RANKS } from '../text/labels.js'

export function proficiency(rank, level, variants, from) {
  const name = `${RANKS[rank]}${from ? ` (${from})` : ''}`
  if (variants.proficiencyWithoutLevel) {
    const penalty = variants.untrainedPenalty ?? -2
    return rank ? [{ label: name, value: rank * 2, type: 'proficiency' }, { label: 'Level', value: level, type: 'level', struck: true, note: 'not added: Proficiency without level' }]
      : [{ label: 'Untrained (Proficiency without level)', value: penalty, type: 'proficiency' }]
  }
  return rank ? [{ label: name, value: rank * 2, type: 'proficiency' }, { label: 'Level', value: level, type: 'level' }] : [{ label: RANKS[0], value: 0, type: 'proficiency' }]
}
