// Automatic Bonus Progression (GM Core p. 83): potency bonuses come with level in place of fundamental runes.
import { valueOf } from './character.js'

const reached = (level, at) => at.filter((l) => l <= level).length
/** The automatic bonuses at a level. `dice` is the number of weapon damage dice devastating attacks give. */
export const abpAt = (level) => ({
  attack: reached(level, [2, 10, 16]),
  dice: 1 + reached(level, [4, 12, 19]),
  defense: reached(level, [5, 11, 18]),
  perception: reached(level, [7, 13, 19]),
  save: reached(level, [8, 14, 20]),
  apex: level >= 17,
})

/** A bonus line of the rule, as a Breakdown names it. */
export const abpLine = (what, value) => value > 0 && { label: `${what} potency (automatic bonus progression)`, value, type: 'potency' }

export const APEX_SLOT = 'abp-apex'

// Skill potency (GM Core p. 83): each slot takes one skill to the bonus `to`, from the one below it.
export const SKILL_POTENCY = [[3, '', 1], [6, '', 1], [9, '-up', 2], [13, '-up', 2], [13, '', 1], [15, '-up', 2], [15, '', 1], [17, '-up', 3], [17, '', 1], [20, '-up', 3], [20, '-up2', 2], [20, '', 1]]
  .map(([level, suffix, to]) => ({ id: `abp-skill-${level}${suffix}`, level, to }))

/** { [skill]: bonus } from the choices of the slots up to a level. `before` stops at that slot. */
export function skillPotency(character, level, before = null) {
  const out = {}
  for (const slot of SKILL_POTENCY) {
    if (slot.id === before || slot.level > level) break
    const skill = valueOf(character, slot.id)
    if (skill && (out[skill] || 0) === slot.to - 1) out[skill] = slot.to
  }
  return out
}
