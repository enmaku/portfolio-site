// { type: 'etchRune', uid, slot, value, index?, selections?, free? }: buy a rune and etch it, or add it for free (found, or crafted by the
// players). `slot`: 'potency' | 'striking' | 'resilient' | 'reinforcing', `value` its number; or 'property', `value` the rune's entry id,
// at `index` to replace the one there. An upgrade costs the difference (GM Core p. 223). Nothing changes when the coins don't reach.
import { runeCost, withRunes, settleArmor } from '../gear/etching.js'
import { spend } from '../gear/money.js'

export default function etchRune(character, action, view) {
  const plan = runeCost(view, action)
  if (!plan) return { character }
  const money = action.free ? character.inventory.money : spend(character.inventory.money, plan.cp)
  if (!money) return { character }
  const next = withRunes(character, action.uid, (runes) => {
    if (action.slot !== 'property') return { ...runes, [action.slot]: action.value }
    const property = [...(runes.property || [])]
    property[action.index ?? property.length] = plan.ref
    return { ...runes, property }
  })
  const paid = !action.free && plan.cp ? ` (${plan.cp / 100} gp)` : ''
  return { character: settleArmor({ ...next, inventory: { ...next.inventory, money } }, view, action.uid), label: `${plan.upgrade ? 'Upgraded' : action.free ? 'Added' : 'Bought and etched'} ${plan.name} on ${plan.on}${paid}` }
}
