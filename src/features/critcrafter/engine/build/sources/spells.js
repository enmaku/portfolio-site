// The spells learned at each level, one step a level before its feats (casting/casters.js).
import { PHASE } from '../levels.js'
import { castersOf, wantedAt, spellsSlotId } from '../../casting/casters.js'

export default function spells(build) {
  const { level } = build
  for (const caster of castersOf(build)) {
    if (!caster.table.book) continue
    build.addSlot({
      id: spellsSlotId(caster.key, level), kind: 'spells', phase: PHASE.spells, source: caster.key, caster,
      label: level === 1 ? 'Spellbook: starting spells' : 'Spellbook: new spells',
    })
  }
}
