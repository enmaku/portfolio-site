// What the character's items weigh (Player Core, "Bulk"). Counted in tenths, so light items add up exactly: ten make 1 Bulk.
import { hasWornUsage } from './items.js'
import { NOT_CARRIED } from './inventory.js'

import { heavier } from './armor.js'
const tenths = (bulk) => Math.round(bulk * 10)
// Fortification makes armor a Bulk heavier.
const runed = (g) => tenths(heavier(g)) * g.qty

/** One row without its contents. */
function ownTenths({ entry, kind, qty, worn }) {
  if (!entry) return 0
  const { bulk, price } = entry.system
  // A container that isn't on your back has its stowed Bulk (a backpack in hand is light).
  if (entry.foundry.type === 'backpack') return tenths(worn && hasWornUsage(entry) ? bulk.value : bulk.heldOrStowed ?? bulk.value) * qty
  let each = tenths(bulk?.value || 0)
  // Armor carried rather than worn has 1 more Bulk, or 1 in all if light (Player Core, "Armor").
  if (kind === 'armor' && !worn) each = each === 1 ? 10 : each + 10
  // Ammunition and the like are weighed by the batch they are sold in: 10 arrows are light.
  return each * Math.floor(qty / (price?.per || 1))
}

/**
 * @returns {{ of: Record<string, number>, containers: Record<string, object>, carried: number }} in tenths: what each item adds where it is,
 *   contents included; each container's { capacity, load, ignored, extradimensional } (load and ignored as they apply now); and all that is carried.
 */
export function weigh(gear) {
  const inside = new Map()
  for (const g of gear) if (g.in) (inside.get(g.in) || inside.set(g.in, []).get(g.in)).push(g)
  const of = {}
  const containers = {}
  const add = (g) => {
    if (g.uid in of) return of[g.uid]
    of[g.uid] = 0 // a loop of containers counts once
    const load = (inside.get(g.uid) || []).reduce((n, x) => n + add(x), 0)
    let counted = load
    if (g.container) {
      const { capacity, extradimensional } = g.container
      const ignored = g.worn && hasWornUsage(g.entry) ? g.container.ignored : 0
      containers[g.uid] = { capacity, load, ignored, extradimensional }
      counted = extradimensional ? 0 : Math.max(0, load - ignored * 10)
    }
    return (of[g.uid] = ownTenths(g) + runed(g) + counted)
  }
  for (const g of gear) add(g)
  const carried = gear.reduce((n, g) => n + (g.in === NOT_CARRIED || (g.in && gear.some((x) => x.uid === g.in)) ? 0 : of[g.uid]), 0)
  return { of, containers, carried }
}

/** 1,000 coins of any kind are 1 Bulk, fewer are none. */
export const coinTenths = ({ pp = 0, gp = 0, sp = 0, cp = 0 }) => Math.max(0, Math.floor((pp + gp + sp + cp) / 1000)) * 10
