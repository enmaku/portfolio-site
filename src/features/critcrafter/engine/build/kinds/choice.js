// A choice inside an entry (Assurance's skill, a fighter's Acrobatics or Athletics). The answer is one of the listed values, which can be
// anything the rules data uses; the interface names each option by a string id.
import { test } from '../../rules/predicate.js'
import { rolled } from '../../rules/elements/choiceSet.js'
import { loreId, isLore, skillName } from '../../text/labels.js'

export const optionId = (value) => (typeof value === 'string' ? value : value?.slug || value?.value || JSON.stringify(value))
const find = (slot, id) => slot.options().find((o) => optionId(o.value) === optionId(id))

export default {
  store(value, { slot }) {
    if (value === null || value === undefined || value === '') return undefined
    const o = find(slot, value)
    if (o) return o.value
    if (!slot.custom) throw new Error(`${slot.id}: "${value}" is not one of its options`)
    return slot.custom === 'lore' ? loreId(value) : value
  },
  text: ({ slot, value }) => (value === undefined || value === null ? '' : typeof value === 'string' && isLore(value) ? skillName(value) : find(slot, value)?.label || optionId(value)),
  filled: ({ value }) => value !== undefined && value !== null,
  problems({ build, slot, value }) {
    const o = find(slot, value)
    if (!o) return slot.custom ? [] : [{ ok: false, text: optionId(value), why: 'no longer one of the options' }]
    return o.predicate && test(o.predicate, optionsAt(build, slot)) === false ? [{ ok: false, text: o.label, why: 'not open to this character' }] : []
  },
  choice({ build, slot }) {
    const have = optionsAt(build, slot)
    const { skills } = build.atWithout(slot.level, slot.inst)
    return {
      count: 1, custom: slot.custom,
      options: slot.options().map((o) => {
        const id = optionId(o.value)
        const fits = test(o.predicate, have) !== false
        const rank = slot.ranks ? skills[id] || 0 : undefined
        return { id, name: o.label, rank, why: fits ? '' : slot.ranks ? (rank ? 'Already trained' : 'Not trained') : 'Not open to this character' }
      }),
    }
  },
}
/** What an option is tested against: the character without this choice's own answer, unless the same entry taken again says it too. */
function optionsAt(build, slot) {
  const { inst, flag } = slot
  const mine = inst.selected[flag]
  const have = build.options.with([], skillsAt(build, slot))
  const own = mine === undefined ? null : rolled(build, slot.rollOption, mine)
  const again = build.entries.some((e) => e !== inst && e.entry === inst.entry && e.selected[flag] === mine)
  return own && !again ? have.without(own) : have
}
/** Ranks at the slot's own level, without what the entry itself does. */
function skillsAt(build, slot) {
  const actor = build.atWithout(slot.level, slot.inst)
  return (term) => { const m = term.match(/^skill:(.+):rank$/); return m ? actor.skills[m[1]] || 0 : term === 'self:level' ? slot.level : null }
}
