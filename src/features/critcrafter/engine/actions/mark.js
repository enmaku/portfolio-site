// { type: 'mark', label, items?, money? }: a history entry for a change the engine has no rule for yet (table state, spells, pets and runes, kept by
// editor/store). `items` and `money` are the inventory after it; coins never go below nothing. Delete it with the last of them.
import { asStored } from '../gear/inventory.js'
import { cleanCoins } from '../gear/money.js'

export default (character, { label, items, money }) => {
  const next = items ? asStored(character, items) : character
  return { character: { ...next, ...(money ? { inventory: { ...next.inventory, money: cleanCoins(money) } } : {}), marks: (character.marks || 0) + 1 }, label }
}
