// Traits an entry gives the character (a versatile heritage's, for example).
import { holds } from '../fact.js'

export default {
  apply(ctx) {
    const { actor, rule } = ctx
    if (!holds(ctx, `Traits: ${[...(rule.add || []), ...(rule.remove || []).map((t) => `not ${t}`)].join(', ')}`)) return
    for (const t of rule.add || []) actor.traits.add(t)
    for (const t of rule.remove || []) actor.traits.delete(t)
  },
}
