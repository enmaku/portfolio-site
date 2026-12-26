// Climb, fly, swim and burrow Speeds: stat "speed:<kind>", from the best BaseSpeed that applies. One that follows the land Speed
// already has the armor's penalty in it.
import { applies } from '../actor.js'
import { evaluate } from '../../rules/formula.js'
import { words } from '../../text/labels.js'
import { penalties } from './speed.js'

const LAND = 'actor.system.movement.speeds.land.value'

export default function speeds({ actor, armor, shield, out }) {
  const best = {}
  // Without what conditions do: they act on these Speeds too.
  const land = out.speed.value - (out.speed.condDelta || 0)
  for (const f of actor.facts) {
    if (f.kind !== 'speed' || f.type === 'land' || applies(actor, f, []) !== true) continue
    const value = Math.floor(evaluate(f.value, (path) => (path === LAND ? land : f.lookup(path))) ?? 0)
    if (value > 0 && !(best[f.type]?.value >= value)) best[f.type] = { value, from: f.from, follows: String(f.value).includes(LAND) }
  }
  return Object.entries(best).map(([type, { value, from, follows }]) => ({
    key: `speed:${type}`, label: `${words(type)} Speed`, selectors: ['speed', `${type}-speed`, 'all-speeds'], min: 5,
    base: [{ label: from, value, type: 'base' }, ...(follows ? [] : penalties(armor, shield))],
  }))
}
