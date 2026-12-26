// { type: 'acknowledge', slot }: accept what is flagged on a slot. A different problem later is flagged again.
import { codesOf } from '../plan.js'
import { withSlot, splitChoice } from '../character.js'

export default function acknowledge(character, { slot: id }, view) {
  const slot = view.slot(id)
  const home = splitChoice(id)?.home || id
  const stored = character.slots[home]
  if (!slot?.problems.length || !stored || slot.status === 'unresolved') return { character }
  // The answers inside an entry are kept with it, and so is what was accepted about them.
  const acknowledged = [...new Set([...(stored.acknowledged || []), ...codesOf(id, slot.problems)])].sort()
  return { character: withSlot(character, home, { ...stored, acknowledged }), label: `${slot.label}: warning acknowledged` }
}
