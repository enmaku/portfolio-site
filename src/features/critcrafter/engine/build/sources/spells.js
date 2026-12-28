// The spells learned at each level, one step a level before its feats (casting/casters.js).
import { PHASE } from '../levels.js'
import { castersOf, wantedAt, spellsSlotId, pickSlotId } from '../../casting/casters.js'

const LABELS = { prepared: 'Spellbook', spontaneous: 'Repertoire' }

export default function spells(build) {
  const { level } = build
  for (const caster of castersOf(build)) {
    // A source of the player's own has no table of what a level adds.
    if (caster.kind === 'custom') continue
    // The roll options predicates ask about a spellcasting source: "spellcasting:tradition:occult".
    const inst = build.entries.find((e) => e.home === caster.home)
    for (const option of [caster.tradition && `spellcasting:tradition:${caster.tradition}`, caster.type && `spellcasting:category:${caster.type}`]) {
      if (option && inst && !build.gained.some((g) => g.option === option)) build.gain(option, inst)
    }
    // Spells chosen out of the book are a step where the feature that asks for them is had, after it.
    for (const pick of caster.picks || []) {
      if (build.entries.find((e) => e.entry.id === pick.feature).level !== level) continue
      build.addSlot({ id: pickSlotId(pick, caster.key), kind: 'spells', phase: PHASE.archetypeSpells, source: caster.key, caster, pick, label: pick.label })
    }
    const want = wantedAt(caster, level)
    // A level that adds no spells has no step (a sorcerer's 20th).
    if (!want.cantrips && !want.spells && !want.curriculum) continue
    // An archetype's spells follow the feats that give them.
    const archetype = caster.kind === 'archetype'
    const which = level === (archetype ? caster.since : 1) ? 'starting spells' : 'new spells'
    build.addSlot({
      id: spellsSlotId(caster.key, level), kind: 'spells', phase: archetype ? PHASE.archetypeSpells : PHASE.spells, source: caster.key, caster,
      label: `${archetype ? `${caster.name} ${LABELS[caster.type].toLowerCase()}` : LABELS[caster.type]}: ${which}`,
    })
  }
}
