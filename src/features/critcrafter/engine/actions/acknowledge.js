// { type: 'acknowledge', slot }: accept what is flagged on a slot. A different problem later is flagged again.
import { keyOf } from '../plan.js'
import { withSlot, splitChoice } from '../character.js'

export default function acknowledge(character, { slot: id }, view) {
  const slot = view.slot(id)
  const home = splitChoice(id)?.home || id
  if (!slot?.problems.length || !character.slots[home]) return { character }
  return { character: withSlot(character, home, { ...character.slots[home], acknowledged: keyOf(slot.problems) }), label: `${slot.label}: warning acknowledged` }
}
