// { type: 'choose', slot, value }: answer a slot, or clear it with null. The value's shape is the slot kind's (build/kinds).
import { KINDS } from '../build/kinds/index.js'
import { splitChoice, withSlot, refOf } from '../character.js'
import { isInside } from '../homes.js'
import { omit } from '../omit.js'
import { prune } from './prune.js'

export default function choose(character, { slot: id, value }, view) {
  const slot = view.build.bySlot.get(id)
  if (!slot) throw new Error(`No slot "${id}" to choose for`)
  const kind = KINDS[slot.kind]
  const next = kind.store(value, { build: view.build, slot })
  const text = next === undefined ? 'cleared' : kind.text({ build: view.build, slot, value: next }) || 'cleared'
  const label = `${slot.label}${slot.level > 1 ? ` (level ${slot.level})` : ''}: ${text}`
  return { character: prune(put(character, slot, next), view.book), label }
}

/** The character with a slot's kept value, without the tidying after: the import does that once, at the end. */
export function put(character, slot, value) {
  const inner = splitChoice(slot.id)
  if (!inner) {
    const had = refOf(character, slot.id)
    // The same entry again keeps the answers inside it; another one drops them, also those inside what it grants.
    if (had?.id && had.id === value?.id) value = had.selections && !value.selections ? { ...value, selections: had.selections } : value
    else if (had) character = forget(character, slot.id)
    return withSlot(character, slot.id, value === undefined ? null
      : { level: slot.level, kind: slot.kind, value, ...(slot.grantedBy ? { grantedBy: slot.grantedBy } : {}), ...(slot.kind === 'feat' && slot.category ? { category: slot.category } : {}) })
  }
  // Inside an entry: kept with the entry. One that wasn't picked (a class feature) gets a record to hold the answer.
  const ref = refOf(character, inner.home) || { id: slot.inst.entry.id, name: slot.inst.entry.name }
  const selections = { ...ref.selections }
  if (value === undefined) delete selections[inner.flag]
  else selections[inner.flag] = value
  const bare = omit(ref, 'selections')
  const kept = Object.keys(selections).length ? { ...bare, selections } : bare
  const stored = character.slots[inner.home] || { level: slot.level, kind: 'granted' }
  const acknowledged = stored.acknowledged?.filter((code) => !code.startsWith(`#${inner.flag}:`)) // a new answer, so nothing is accepted about it
  if (stored.kind === 'granted' && !kept.selections) return withSlot(character, inner.home, null)
  return withSlot(character, inner.home, { ...omit(stored, 'acknowledged', 'imported'), value: kept, ...(acknowledged?.length ? { acknowledged } : {}) })
}

/** Without the answers inside what a slot's entry grants. What was picked for a slot it grants stays, to be judged by the new plan. */
function forget(character, home) {
  for (const [id, stored] of Object.entries(character.slots)) if (isInside(id, home) && (isGranted(stored) || stored.kind === 'languages')) character = withSlot(character, id, null)
  return character
}
const isGranted = (stored) => !!stored.granted || stored.kind === 'granted'
