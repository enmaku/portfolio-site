// { type: 'buyItem', item, uid?, qty?, in? }: addItem at the listed Price. Nothing changes when the coins don't reach.
import addItem from './addItem.js'
import { spend } from '../gear/money.js'
import { costOf } from '../gear/value.js'

export default function buyItem(character, action, view) {
  const money = spend(character.inventory.money, costOf(view.book.get(action.item), action.qty ?? 1))
  if (!money) return { character }
  const added = addItem(character, action, view)
  return { character: { ...added.character, inventory: { ...added.character.inventory, money } }, label: added.label.replace(/^Added/, 'Bought') }
}
