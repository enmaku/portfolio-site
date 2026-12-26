// { type: 'transferRune', uid, slot, index?, to, swap?, free? }: move a rune onto the item `to`, or into a new runestone when `to`
// is null. `slot` and `index` as etchRune has them; from a runestone they are not needed, and the stone is destroyed unless the rune
// that was there goes into it. `swap`: the index of the property rune that comes back. Nothing changes when the coins don't reach.
import { transferPlan } from '../gear/transfer.js'
import { withRunes, settleArmor } from '../gear/etching.js'
import { RUNESTONE } from '../gear/runes.js'
import { spend } from '../gear/money.js'
import { newUid, withItems, shownName, NOT_CARRIED } from '../gear/inventory.js'
import removeItem from './removeItem.js'

/** `runes` with `ref` (and its `value`) where `rune` goes, in place of the one at `at`; a null `ref` takes it out. */
function placed(runes, rune, at, ref, value) {
  if (rune.slot !== 'property') return { ...runes, [rune.slot]: ref ? value : 0 }
  const property = [...(runes.property || [])]
  if (ref) property[at ?? property.length] = ref
  else property.splice(at, 1)
  return { ...runes, property }
}

export default function transferRune(character, action, view) {
  const plan = transferPlan(view, action)
  // Never onto an item whose own rune is as good: the one moved would be lost.
  const money = plan && !plan.whys.some((w) => w.k === 'name') && spend(character.inventory.money, plan.cp)
  if (!money) return { character }
  const { from, to, rune, back } = plan
  const stone = from.id === RUNESTONE
  let next = { ...character, inventory: { ...character.inventory, money } }
  if (to) next = withRunes(next, to.uid, (r) => placed(r, rune, action.swap, rune.ref, rune.value))
  else {
    const item = view.book.get(RUNESTONE)
    const row = { uid: newUid(next.inventory.items), item: { id: item.id, name: item.name }, qty: 1, in: from.in === NOT_CARRIED ? NOT_CARRIED : null, runes: { property: [rune.ref] } }
    next = withItems(next, [...next.inventory.items, row])
  }
  if (!stone) next = withRunes(next, from.uid, (r) => placed(r, rune, action.index, back?.ref, back?.value))
  else if (back) next = withRunes(next, from.uid, () => ({ property: [back.ref] }))
  else next = removeItem(next, { uid: from.uid }, view).character
  next = settleArmor(settleArmor(next, view, from.uid), view, to?.uid)

  const paid = plan.cp ? ` (${plan.cp / 100} gp)` : ''
  const label = !to ? `Moved ${rune.name} from ${shownName(from)} into a runestone${paid}`
    : back ? `Swapped ${rune.name} (${shownName(from)}) with ${back.name} (${shownName(to)})${paid}`
      : `Moved ${rune.name} from ${shownName(from)} to ${shownName(to)}${paid}`
  return { character: next, label }
}
