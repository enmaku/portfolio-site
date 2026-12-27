// The light mortar innovation's modifications (Battlecry! pg. 64; table:light-mortar): Foundry lists them only in prose.
// An inventor chooses one initial modification with the innovation (1st), a breakthrough one with Breakthrough Innovation
// (7th) and a revolutionary one with Revolutionary Innovation (15th); each later step may take an earlier grade's
// modification instead ("As usual, you can choose an initial ... instead if you prefer"), and one already had isn't offered.
// Manifold Modifications gives another initial one.
import { answerOf, choiceId } from '../../character.js'
import { LIGHT_MORTAR } from '../../gear/lightMortar.js'
import { PHASE } from '../levels.js'

/** What gives a modification step: the entry in play, the flag and label of its slot, and the highest grade it offers. */
const STEPS = [
  // An inventor's own innovation, at the level the innovation was gained (see below).
  ['initialModification', 'Light mortar: initial modification', 1],
  ['breakthroughModification', 'Light mortar: breakthrough modification', 2],
  ['revolutionaryModification', 'Light mortar: revolutionary modification', 3],
  ['manifoldModification', 'Light mortar: manifold modification', 1],
]
const GIVEN = {
  initialModification: (build, inst) => build.entries.some((e) => e.entry.id === 'class:inventor') && inst.level === build.level,
  breakthroughModification: (build) => build.entries.some((e) => e.entry.id === 'classFeature:breakthrough-innovation' && e.level === build.level),
  revolutionaryModification: (build) => build.entries.some((e) => e.entry.id === 'classFeature:revolutionary-innovation' && e.level === build.level),
  manifoldModification: (build) => build.entries.some((e) => e.entry.id === 'feat:manifold-modifications' && e.level === build.level),
}

export default function lightMortar(build) {
  const inst = build.entries.find((e) => e.entry.id === LIGHT_MORTAR)
  const table = build.book.get('table:light-mortar')
  if (!inst || !table) return
  for (const [flag, label, grade] of STEPS) {
    if (!GIVEN[flag](build, inst)) continue
    const id = choiceId(inst.home, flag)
    if (build.slots.some((s) => s.id === id)) continue
    const taken = () => new Set(build.slots.filter((s) => s.inst === inst && s.lightMortar && s.id !== id).map((s) => answerOf(build.character, s.id)).filter(Boolean))
    build.addSlot({
      id, level: build.level, kind: 'choice', phase: flag === 'initialModification' ? inst.phase : PHASE.feats, flag, inst,
      lightMortar: true, label, grantedBy: inst.home, from: inst.entry.name,
      options: () => {
        const have = taken()
        return table.rows.filter((r) => r.grade <= grade).map((r) => ({ value: r.id, label: r.name, why: have.has(r.id) ? 'Already chosen' : '' }))
      },
    })
  }
}
