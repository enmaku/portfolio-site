// Trained skills at level 1, more when Intelligence rises, and skill increases.
import { PHASE } from '../levels.js'
import { valueOf } from '../../character.js'
import { namedSkill } from '../overlap.js'

export const intelligence = (build, level) => (level < 1 ? 0 : Math.max(0, build.at(level).attributes.int.modifier))

/** How often a fixed training of level 1 repeats a skill already trained: each time, another skill is chosen instead
 * (Player Core, "Skills": becoming trained in a skill you're already trained in). */
export function doubled(build) {
  const seen = new Set()
  return build.at(1).trainings.filter((id) => (seen.has(id) ? true : (seen.add(id), false))).length
}

function among(build, rule) {
  const other = rule.alsoTrainedBy && build.entries.filter((e) => e.entry.system.traits?.otherTags?.includes(rule.alsoTrainedBy)).flatMap((e) => (e.entry.system.rules || []).map(namedSkill).filter(Boolean))
  return [...new Set([...rule.skills, ...(other || [])])]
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
  for (const { inst, rule } of build.increases) {
    if (!(rule.levels?.filter((l) => l >= inst.level) ?? [inst.level]).includes(level)) continue
    build.addSlot({ id: `granted:${inst.home}:increase-${level}`, kind: 'skill', phase: PHASE.skills, label: `Skill increase: ${inst.entry.name}`, grantedBy: inst.home, among: among(build, rule) })
  }
  if (build.slots.some((s) => s.level === level && (s.kind === 'skills' || s.kind === 'skill') && valueOf(build.character, s.id))) build.changed()
}
