// The runic repertoire's steps (../../runesmith.js): a runesmith's at the levels it grows, a feat's when the feat is taken.
import { PHASE } from '../levels.js'
import { isDiacritic } from '../../runesmith.js'

export default function runes(build) {
  for (const row of build.book.repertoire) {
    if (row.learns) {
      const inst = build.entries.find((e) => e.entry.id === row.from)
      const count = inst && row.learns[build.level]
      const label = `Runic repertoire: ${build.level === 1 ? 'starting' : 'new'} runes`
      if (count) step(build, inst, { id: `runes:class:${build.level}`, count, label, phase: PHASE.spells })
      continue
    }
    for (const inst of build.entries.filter((e) => e.level === build.level && e.entry.id === row.from)) {
      const label = `${inst.entry.name}: ${row.known ? 'your rune' : 'runes'}`
      step(build, inst, { id: `runes:${inst.home}`, count: row.count, maxLevel: row.maxLevel, known: !!row.known, from: inst.entry.name, label, phase: PHASE.feats })
    }
  }
}

/** A rune learned answers "rune:atryl", and a diacritic one "rune:diacritic", for prerequisites. */
function step(build, inst, { maxLevel, ...slot }) {
  // A class's own step stands by itself, as a spellbook's does; a feat's goes under the feat.
  build.addSlot({ kind: 'runes', ...(slot.from ? { inst } : {}), maxLevel: Math.min(maxLevel ?? build.level, build.level), ...slot })
  if (slot.known) return
  for (const ref of build.character.slots[slot.id]?.value || []) {
    const entry = build.book.get(ref.id)
    if (!entry) continue
    build.gain(`rune:${ref.id.split(':')[1]}`, inst)
    if (isDiacritic(entry)) build.gain('rune:diacritic', inst)
  }
}
