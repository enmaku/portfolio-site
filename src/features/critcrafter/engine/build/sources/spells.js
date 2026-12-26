// The spells learned at each level, one step a level before its feats (casting/casters.js).
import { PHASE } from '../levels.js'
import { castersOf, wantedAt, spellsSlotId } from '../../casting/casters.js'

const LABELS = { prepared: 'Spellbook', spontaneous: 'Repertoire' }

export default function spells(build) {
  const { level } = build
  for (const caster of castersOf(build)) {
    const want = wantedAt(caster, level)
    // A level that adds no spells has no step (a sorcerer's 20th).
    if (!want.cantrips && !want.spells && !want.curriculum) continue
    build.addSlot({
      id: spellsSlotId(caster.key, level), kind: 'spells', phase: PHASE.spells, source: caster.key, caster,
      label: `${LABELS[caster.type]}: ${level === 1 ? 'starting spells' : 'new spells'}`,
    })
  }
}
