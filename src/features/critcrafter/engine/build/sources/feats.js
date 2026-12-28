// The feat slots a class gives, at the levels its data names. Before a class is chosen only the level 1 ancestry feat is
// known to come.
import { PHASE } from '../levels.js'
import { refOf } from '../../character.js'

const GROUPS = [['ancestry', 'ancestryFeatLevels', 'Ancestry feat'], ['class', 'classFeatLevels', 'Class feat'], ['skill', 'skillFeatLevels', 'Skill feat'], ['general', 'generalFeatLevels', 'General feat']]

export default function feats(build) {
  const cls = build.entries.find((e) => e.entry.category === 'class')?.entry
  for (const [category, field, label] of GROUPS) {
    const at = cls ? cls.system[field]?.value || [] : category === 'ancestry' ? [1] : []
    if (at.includes(build.level)) featSlot(build, { id: `${category}-${build.level}`, category, label, phase: PHASE.feats, ...limit(build, category) })
  }
}

/** What a class feature makes of the class's own slot at this level: Skillful Lessons takes skill feats of some skills only. */
function limit(build, category) {
  const row = build.book.featSlots.find((r) => r.category === category && r.levels?.includes(build.level) && build.entries.some((e) => e.entry.id === r.from))
  return row ? { attributes: row.attributes, skills: row.skills && skillsOf(build, row), allow: row.allow, label: row.label } : {}
}

/** The skills a row names: each always, or only with an entry (a swashbuckler's style). */
export const skillsOf = (build, row) => row.skills.filter((s) => !s.with || build.entries.some((e) => e.entry.id === s.with)).map((s) => s.skill)

/** A feat slot and, when it is filled, the feat and what comes with it. */
export function featSlot(build, slot) {
  build.addSlot({ kind: 'feat', ...slot })
  const ref = refOf(build.character, slot.id)
  const entry = ref && build.book.get(ref.id)
  if (entry && !slot.dormant) build.add(entry, { home: slot.id, selections: ref.selections, phase: slot.phase })
}
