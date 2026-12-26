import { SKILLS, isLore } from '../text/labels.js'

/** Whether a choice inside an entry is of a skill: its answer is for the solver when the export doesn't name it. */
export function isSkillChoice(slot) {
  if (slot.ranks || slot.custom === 'lore' || slot.trains) return true
  const options = slot.options()
  return !!options.length && options.every((o) => typeof o.value === 'string' && (o.value in SKILLS || isLore(o.value)))
}
