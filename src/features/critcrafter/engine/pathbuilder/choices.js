import { SKILLS, isLore } from '../text/labels.js'

/** The skill an option stands for: its id, or the id in the rank it raises ("system.skills.arcana.rank"). */
export const skillOf = (value) => String(value).replace(/^system\.skills\.(.+)\.rank$/, '$1')

/** Whether a choice inside an entry is of a skill: its answer is for the solver when the export doesn't name it. */
export function isSkillChoice(slot) {
  if (slot.ranks || slot.custom === 'lore' || slot.trains) return true
  const options = slot.options()
  return !!options.length && options.every((o) => typeof o.value === 'string' && (skillOf(o.value) in SKILLS || isLore(skillOf(o.value))))
}
