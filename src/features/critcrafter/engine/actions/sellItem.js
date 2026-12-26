// { type: 'sellItem', uid, qty?, runes? }: the item, or `qty` of a stack, for half its value. `runes` are the runes on it that count
// (itemValue's lines), until the engine holds them itself. What was inside a sold container stays where it was.
import removeItem from './removeItem.js'
import { handle } from '../gear/loadout.js'
import { earn } from '../gear/money.js'
import { salePrice } from '../gear/value.js'

export default function sellItem(character, { uid, qty, runes = [] }, view) {
  const found = handle(character, view, uid)
  const stored = character.inventory.items.find((it) => it.uid === uid)
  if (!found?.item.entry) return { character }
  const n = Math.min(qty ?? stored.qty, stored.qty)
  if (!Number.isInteger(n) || n < 1) return { character }
  const price = salePrice(found.item.entry, { qty: n, material: stored.material, runes })
  const left = n < stored.qty
    ? { ...character, inventory: { ...character.inventory, items: character.inventory.items.map((it) => (it.uid === uid ? { ...it, qty: it.qty - n } : it)) } }
    : removeItem(character, { uid }, view).character
  return { character: { ...left, inventory: { ...left.inventory, money: earn(character.inventory.money, price) } }, label: `Sold ${n > 1 ? `${n} × ` : ''}${found.name}` }
}
