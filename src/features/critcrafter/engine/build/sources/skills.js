// Trained skills at level 1, more when Intelligence rises, and skill increases.
import { PHASE } from '../levels.js'
import { valueOf } from '../../character.js'
import { skillsOf } from './feats.js'

export const intelligence = (build, level) => (level < 1 ? 0 : Math.max(0, build.at(level).attributes.int.modifier))

/** How often a fixed training of level 1 repeats a skill already trained: each time, another skill is chosen instead
 * (Player Core, "Skills": becoming trained in a skill you're already trained in). */
export function doubled(build) {
  const seen = new Set()
  return build.at(1).trainings.filter((id) => (seen.has(id) ? true : (seen.add(id), false))).length
}

export default function skills(build) {
  const { level } = build
  const cls = build.entries.find((e) => e.entry.category === 'class')?.entry
  if (level === 1) {
    build.addSlot({ id: 'skills:class', kind: 'skills', phase: PHASE.skills, label: 'Trained skills', source: 'class' })
  } else if (cls && intelligence(build, level) > intelligence(build, level - 1)) {
    build.addSlot({ id: `skills:int-${level}`, kind: 'skills', phase: PHASE.skills, label: 'New trained skill (Intelligence)', source: 'intelligence' })
  }
  if (cls?.system.skillIncreaseLevels.value.includes(level)) build.addSlot({ id: `skill-increase-${level}`, kind: 'skill', phase: PHASE.skills, label: 'Skill increase' })
  // One more increase that a class feature gives, of its own skills only (Stylish Tricks).
  for (const row of build.book.featSlots) {
    if (row.category !== 'skill-increase' || !row.levels.includes(level) || !build.entries.some((e) => e.entry.id === row.from)) continue
    build.addSlot({ id: `skill-increase-${level}:${row.from.split(':')[1]}`, kind: 'skill', phase: PHASE.skills, label: row.label, only: skillsOf(build, row) })
  }
  if (build.slots.some((s) => s.level === level && (s.kind === 'skills' || s.kind === 'skill') && valueOf(build.character, s.id))) build.changed()
}
