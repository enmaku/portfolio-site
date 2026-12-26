// Runes that reach Strikes they aren't etched on: invested handwraps of mighty blows on unarmed attacks, and doubling rings from
// one melee weapon in hand to the other (GM Core, each item's entry).
import { isHandwraps, usageProblem } from './runes.js'
import { handsFor, isSpecific } from './items.js'
import { shownName } from './inventory.js'

const RINGS = ['equipment:doubling-rings', 'equipment:doubling-rings-greater']
const on = (g) => g.carried && g.invested && (g.worn || g.held > 0)
const suits = (entry) => (r) => r.status === 'active' && (!r.entry || !usageProblem(entry, r.entry))

/** `gear` and `strikes` of gearAt, each with the runes it works with in `etched`; `etched.via` names the item that lends them. */
export function shareRunes(gear, strikes) {
  const wraps = gear.find((g) => isHandwraps(g.entry) && on(g))
  const unarmed = (g) => (wraps && g.entry?.system.category === 'unarmed' && !isHandwraps(g.entry)
    ? { ...g, etched: { ...wraps.etched, via: shownName(wraps), property: wraps.etched.property.filter(suits(g.entry)) } } : g)
  return [...double(gear), ...strikes].map(unarmed)
}

function double(gear) {
  const rings = gear.find((g) => RINGS.includes(g.id) && on(g))
  // Both hands wield a melee weapon: one that needs two hands isn't wielded in one.
  const wielded = gear.filter((g) => g.kind === 'weapon' && g.held > 0 && !g.entry.system.range && g.held >= handsFor(g.entry))
  if (!rings || wielded.length !== 2) return gear
  const greater = rings.id.endsWith('-greater')
  // The better weapon is taken to be in the gold ring's hand.
  const worth = ({ etched }) => etched.counts.potency * 100 + etched.counts.striking * 10 + (greater ? etched.property.filter((r) => r.status === 'active').length : 0)
  const [from, to] = [...wielded].sort((a, b) => worth(b) - worth(a))
  const { potency, striking } = from.etched.counts
  const property = greater && !isSpecific(to.entry) ? from.etched.property.filter(suits(to.entry)) : to.etched.property
  const etched = { ...to.etched, counts: { ...to.etched.counts, potency, striking }, property, via: shownName(rings) }
  return gear.map((g) => (g === to ? { ...g, etched } : g))
}
