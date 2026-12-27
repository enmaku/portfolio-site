// { type: 'addItem', item, uid?, qty?, in?, nickname? }: a new item, by entry id. `item` may also be a ref the bundle doesn't have ({ name, unsupported }).
// `in` is a container's uid, 'not-carried', or null for carried. More than one of what doesn't stack makes a row each; what stacks joins the
// row of it that is there, unless a uid or nickname asks for its own. A kit gives what is in it.
import { newUid, withItems } from '../gear/inventory.js'
import { isStackable } from '../gear/items.js'

/** Put `qty` of an entry (or of a ref the bundle doesn't have) into `items`; returns the uid of the first row. */
function put(items, book, { entry, ref, uid, qty, at, nickname }) {
  if (entry?.foundry.type === 'kit') {
    for (let i = 0; i < qty; i++) unpack(items, book, entry.system.items, at)
    return null
  }
  const stacks = !!entry && isStackable(entry)
  const same = stacks && !uid && !nickname ? items.findIndex((it) => it.item.id === entry.id && it.in === at && !it.nickname && !it.granted) : -1
  if (same >= 0) {
    items[same] = { ...items[same], qty: items[same].qty + qty }
    return items[same].uid
  }
  const rows = entry && !stacks ? qty : 1
  let first = null
  for (let i = 0; i < rows; i++) {
    const id = i === 0 && uid ? uid : newUid(items)
    first ??= id
    items.push({ uid: id, item: ref, qty: rows > 1 ? 1 : qty, in: at, ...(nickname ? { nickname } : {}) })
  }
  return first
}

function unpack(items, book, contents, at) {
  for (const part of Object.values(contents)) {
    const entry = book.get(part.uuid) || null
    const ref = entry ? { id: entry.id, name: entry.name } : { name: part.name, unsupported: { kind: 'item' } }
    const uid = put(items, book, { entry, ref, qty: part.quantity, at })
    if (part.items) unpack(items, book, part.items, uid)
  }
}

export default function addItem(character, { item, uid, qty = 1, in: at = null, nickname }, view) {
  const items = [...character.inventory.items]
  const entry = typeof item === 'string' ? view.book.get(item) : null
  if (!entry && !item?.unsupported) throw new Error(`addItem: no entry ${item?.id || item} in the rules`)
  if (items.some((it) => it.uid === uid)) throw new Error(`addItem: there is an item "${uid}" already`)
  const ref = entry ? { id: entry.id, name: entry.name } : item
  put(items, view.book, { entry, ref, uid, qty, at, nickname })
  return { character: withItems(character, items), label: `Added ${qty > 1 ? `${qty} × ` : ''}${ref.name}` }
}
