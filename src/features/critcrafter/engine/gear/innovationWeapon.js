// The weapon innovation comes with its weapon (#1040): choosing one puts it in the inventory at no cost, and choosing another puts that
// one in its place. It is marked `granted`. Only a change of the choice does anything, so a weapon the player removed stays removed.
import { newUid, withItems } from './inventory.js'
import { omit } from '../omit.js'

const GRANT = 'weaponInnovation'

const chosen = (character) => Object.entries(character.slots).find(([id]) => id.endsWith(`:${GRANT}`))?.[1].value?.id

/** `after`, with the inventory following what changed of the weapon innovation since `before`. */
export function followInnovation(before, after, book) {
  const now = chosen(after)
  if (now === chosen(before)) return after
  const { items } = after.inventory
  const granted = items.find((it) => it.granted === GRANT)
  const entry = now && book.get(now)
  // One the character has already is the innovation as it is, so the free one is given up as if there were none.
  const had = entry && items.some((it) => it !== granted && it.item.id === entry.id)
  if (entry && !had) {
    const ref = { id: entry.id, name: entry.name }
    if (granted) {
      // The same item with another weapon in it: its runes, name and place stay. How it was held may not fit, so it is put away.
      const swapped = { ...omit(granted, 'held', 'selections'), item: ref }
      const table = { ...after.table, use: omit(after.table.use, granted.uid), grips: omit(after.table.grips, granted.uid) }
      return withItems(after, items.map((it) => (it === granted ? swapped : it)), table)
    }
    return withItems(after, [...items, { uid: newUid(items), item: ref, qty: 1, in: null, granted: GRANT }])
  }
  // No free weapon any more. What was paid for on it (runes, a material) stays, as an item like any other.
  if ((now && !had) || !granted) return after
  if (granted.runes || granted.material) return withItems(after, items.map((it) => (it === granted ? omit(it, 'granted') : it)))
  return withItems(after, items.filter((it) => it !== granted).map((it) => (it.in === granted.uid ? { ...it, in: granted.in } : it)))
}
