// The skill a skill potency of Automatic Bonus Progression goes to: a new one at +1, or one raised by one (GM Core p. 83).
import { skillPotency } from '../../abp.js'
import { SKILLS, isLore, skillName } from '../../text/labels.js'

const why = ({ build, slot }, skill) => {
  const has = skillPotency(build.character, slot.level, slot.id)[skill] || 0
  if (has === slot.to - 1) return ''
  return slot.to === 1 ? `Already has +${has}` : `Has no +${slot.to - 1} to raise`
}

export default {
  store: (v) => v || undefined,
  text: ({ value }) => (value ? skillName(value) : ''),
  filled: ({ value }) => !!value,
  problems(ctx) {
    const reason = why(ctx, ctx.value)
    return reason ? [{ code: 'potency', ok: false, text: skillName(ctx.value), why: reason.toLowerCase() }] : []
  },
  choice(ctx) {
    const { skills } = ctx.build.at(ctx.slot.level)
    const ids = [...Object.keys(SKILLS), ...Object.keys(skills).filter((id) => isLore(id) && skills[id])]
    return { count: 1, options: ids.map((id) => ({ id, name: skillName(id), why: why(ctx, id) })) }
  },
}
