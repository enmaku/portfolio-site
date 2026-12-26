// Becoming trained in a skill you're already trained in: another skill is chosen instead (Player Core, "Skills"). At level 1 the class's
// trained skills grow by it (sources/skills.js, `doubled`); later an entry that says so in its text gets a choice of its own.
import { PHASE } from './levels.js'
import { isLore, loreId, words } from '../text/labels.js'

const SAYS_SO = /already (be )?trained|would (automatically )?become trained/i

/** The skill a rule writes by name ("system.skills.arcana.rank"), or null. */
export const namedSkill = (rule) => (rule.key === 'ActiveEffectLike' && rule.path.match(/^system\.skills\.([^.{]+)\.rank$/)?.[1].replace(/^(.+)-lore$/, (all, name) => loreId(words(name)))) || null

/** The skills an entry trains whatever the player chooses: its own data, and the Lore of a feat it grants. */
export function literalSkills(entry) {
  const { rules = [], trainedSkills } = entry.system
  return [
    ...(trainedSkills?.value || []), ...(trainedSkills?.lore || []).map(loreId),
    ...rules.filter((r) => r.value === 1 && !r.predicate).map(namedSkill).filter(Boolean),
    ...rules.filter((r) => r.key === 'GrantItem').map((r) => r.preselectChoices?.lore).filter((l) => l?.startsWith('lore:')),
  ]
}

/** Call before the entry is brought into play. */
export function overlapSlot(build, entry, home, phase) {
  if (build.level === 1 || !SAYS_SO.test(entry.description || '')) return
  const skills = literalSkills(entry)
  if (!skills.length) return
  const have = build.at(build.level).skills
  const count = skills.filter((id) => have[id]).length
  if (!count) return
  // "Trained in another Lore skill of your choice": only a Lore replaces it.
  const loreOnly = /another Lore/i.test(entry.description) && skills.every(isLore)
  build.addSlot({ loreOnly, id: `granted:${home}:trained`, kind: 'skills', phase: Math.max(phase ?? 0, PHASE.feats), label: `Trained instead: ${entry.name}`, grantedBy: home, source: 'overlap', count })
  build.changed()
}
