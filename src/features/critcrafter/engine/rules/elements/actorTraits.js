// Traits an entry gives the character (a versatile heritage's, for example).
import { holds } from '../fact.js'
import { inject } from '../inject.js'

export default {
  apply(ctx) {
    const { actor, rule, injection } = ctx
    // A trait can be the answer to a choice (a champion's sanctification); unanswered, it adds nothing.
    const [add, remove] = [rule.add, rule.remove].map((list) => (list || []).map((t) => inject(t, injection)).filter(Boolean))
    if (!holds(ctx, `Traits: ${[...add, ...remove.map((t) => `not ${t}`)].join(', ')}`)) return
    for (const t of add) actor.traits.add(t)
    for (const t of remove) actor.traits.delete(t)
  },
}
