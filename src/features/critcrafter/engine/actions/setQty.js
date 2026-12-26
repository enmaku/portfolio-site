// { type: 'setQty', uid, qty }: how many, of an item that stacks.
import { withItems } from '../gear/inventory.js'
import { handle } from '../gear/loadout.js'

export default function setQty(character, { uid, qty }, view) {
  const found = handle(character, view, uid)
  if (!found?.item.stackable || !Number.isInteger(qty) || qty < 1 || qty === found.item.qty) return { character }
  const items = character.inventory.items.map((it) => (it.uid === uid ? { ...it, qty } : it))
  return { character: withItems(character, items), label: `${found.name} × ${qty}` }
}
