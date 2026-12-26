// { type: 'addItem', item, uid?, qty?, in?, nickname? }: a new item, by entry id. `item` may also be a ref the bundle doesn't have ({ name, unsupported }).
// `in` is a container's uid, 'not-carried', or null for carried. More than one of what doesn't stack makes a row each.
import { newUid, withItems } from '../gear/inventory.js'
import { isStackable } from '../gear/items.js'

export default function addItem(character, { item, uid, qty = 1, in: at = null, nickname }, view) {
  const { items } = character.inventory
  const entry = typeof item === 'string' ? view.book.get(item) : null
  if (!entry && !item?.unsupported) throw new Error(`addItem: no entry ${item?.id || item} in the rules`)
  if (items.some((it) => it.uid === uid)) throw new Error(`addItem: there is an item "${uid}" already`)
  const ref = entry ? { id: entry.id, name: entry.name } : item
  const rows = entry && !isStackable(entry) ? qty : 1
  const next = [...items]
  for (let i = 0; i < rows; i++) next.push({ uid: i === 0 && uid ? uid : newUid(next), item: ref, qty: rows > 1 ? 1 : qty, in: at, ...(nickname ? { nickname } : {}) })
  return { character: withItems(character, next), label: `Added ${qty > 1 ? `${qty} × ` : ''}${ref.name}` }
}
