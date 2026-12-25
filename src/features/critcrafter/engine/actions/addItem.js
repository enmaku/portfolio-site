// { type: 'addItem', item, uid?, qty?, in?, nickname? }: a new item, by entry id. `item` may also be a ref the bundle doesn't have ({ name, unsupported }).
// `in` is a container's uid, 'not-carried', or null for carried.
import { newUid, withItems } from '../gear/inventory.js'

export default function addItem(character, { item, uid, qty = 1, in: at = null, nickname }, view) {
  const { items } = character.inventory
  const entry = typeof item === 'string' ? view.book.get(item) : null
  if (!entry && !item?.unsupported) throw new Error(`addItem: no entry ${item?.id || item} in the rules`)
  if (items.some((it) => it.uid === uid)) throw new Error(`addItem: there is an item "${uid}" already`)
  const ref = entry ? { id: entry.id, name: entry.name } : item
  const added = { uid: uid || newUid(items), item: ref, qty, in: at, ...(nickname ? { nickname } : {}) }
  return { character: withItems(character, [...items, added]), label: `Added ${qty > 1 ? `${qty} × ` : ''}${ref.name}` }
}
