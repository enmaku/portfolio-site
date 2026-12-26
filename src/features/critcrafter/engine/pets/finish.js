// A pet's numbers from the lines the rules give: the conditions on that pet, then the user's custom modifier. Rule elements of the
// character's entries never reach a pet.
import { stack, total } from '../numbers/stack.js'
import { conditionLines } from '../conditions/index.js'
import { petStat } from '../statKeys.js'

/**
 * @param {{ id: string, label: string, base: object[], selectors: string[], attribute?: string, rank?: number, damage?: object, min?: number }[]} defs
 *   `id` is the stat key without its pet ("ac", "strike:unarmed:jaws").
 * @returns {object} by stat key "pet:<key>:<id>", each in the shape of the sheet's stats.
 */
export function finishStats(defs, { key, character, level }) {
  const applied = character.table.conditions?.[key] || []
  return Object.fromEntries(defs.map(({ id, base, selectors, min = null, ...def }) => {
    const stat = petStat(key, id)
    const conditions = conditionLines(applied, selectors, level)
    const counted = (more) => {
      const lines = stack(base.filter(Boolean), more)
      for (const c of character.modifiers) if (c.stat === stat) lines.push({ label: c.label || 'Custom modifier', value: c.amount, type: 'untyped', custom: true, ...(c.note ? { note: c.note } : {}) })
      const value = total(lines)
      if (min !== null && value < min) lines.push({ label: `Never below ${min}`, value: min - value, type: 'untyped' })
      return lines
    }
    const lines = counted(conditions.lines)
    const condDelta = conditions.lines.length ? { condDelta: total(lines) - total(counted([])) } : {}
    return [stat, { ...def, ...condDelta, key: stat, value: total(lines), lines, situational: [...(def.situational || []), ...conditions.situational] }]
  }))
}
