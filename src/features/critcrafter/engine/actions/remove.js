// { type: 'remove', slots: [ids] }: take answers away for good: an orphaned feat, or dormant ones with what they granted.
import { withSlot } from '../character.js'
import { prune } from './prune.js'

export default function remove(character, { slots }, view) {
  const all = new Set(slots)
  for (let size = 0; size !== all.size;) {
    size = all.size
    for (const [id, s] of Object.entries(character.slots)) if (all.has(s.grantedBy)) all.add(id)
  }
  const names = [...all].filter((id) => character.slots[id]).map((id) => character.slots[id].value.name).filter(Boolean)
  let next = character
  for (const id of all) next = withSlot(next, id, null)
  return { character: prune(next, view.book), label: names.length === 1 ? `Delete ${names[0]}` : `Delete ${names.length} choices` }
}
