// A skill increase: one skill goes up a rank. Expert at most below level 7, master at most below level 15
// (Player Core, "Skill Increases").
import { RANKS, SKILLS, skillName, isLore } from '../../text/labels.js'

const cap = (level) => (level >= 15 ? 4 : level >= 7 ? 3 : 2)
const either = (ids) => ids.map(skillName).join(' or ')
export default {
  store: (v) => v || undefined,
  text: ({ value }) => (value ? skillName(value) : ''),
  filled: ({ value }) => !!value,
  problems({ build, slot, value }) {
    if (slot.only && !slot.only.includes(value)) return [{ code: 'other-category', ok: false, text: skillName(value), why: `not ${either(slot.only)}` }]
    const rank = build.at(slot.level).already[slot.id] || 0
    return rank >= cap(slot.level) ? [{ code: 'highest-rank', ok: false, text: skillName(value), why: `already ${RANKS[rank].toLowerCase()}, the highest rank at level ${slot.level}` }] : []
  },
  choice({ slot, without }) {
    const { skills } = without.at(slot.level)
    const max = cap(slot.level)
    const ids = [...Object.keys(SKILLS), ...Object.keys(skills).filter((id) => isLore(id) && skills[id])]
    return {
      count: 1, notes: [`${slot.only ? either(slot.only) : 'One skill'} goes up a step. Highest rank at level ${slot.level}: ${RANKS[max].toLowerCase()}.`],
      options: ids.map((id) => ({ id, name: skillName(id), rank: skills[id] || 0, why: slot.only && !slot.only.includes(id) ? `Not ${either(slot.only)}` : (skills[id] || 0) >= max ? `Already ${RANKS[skills[id]].toLowerCase()}` : '' })),
    }
  },
}
