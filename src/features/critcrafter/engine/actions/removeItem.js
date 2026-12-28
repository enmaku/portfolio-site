// { type: 'removeItem', uid }: the item goes; what is inside it stays where the container was.
import { withItems } from '../gear/inventory.js'
import { handle } from '../gear/loadout.js'

export default function removeItem(character, { uid }, view) {
  const found = handle(character, view, uid)
  if (!found) return { character }
  const items = character.inventory.items.filter((it) => it.uid !== uid).map((it) => (it.in === uid ? { ...it, in: found.item.in } : it))
  return { character: withItems(character, items), label: `Removed ${found.name}` }
}
