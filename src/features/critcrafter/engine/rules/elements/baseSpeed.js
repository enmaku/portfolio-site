// A Speed of one kind. The value may follow the land Speed, so it is worked out with the stats (numbers/stats/speed.js).
import { inject } from '../inject.js'
import { addFact, lookupFor, cannot } from '../fact.js'

export default {
  priority: () => 100,
  apply(ctx) {
    const type = inject(ctx.rule.selector, ctx.injection)?.replace(/-speed$/, '')
    const value = inject(ctx.rule.value, ctx.injection)
    if (!['land', 'burrow', 'climb', 'fly', 'swim'].includes(type) || value === undefined) return cannot(ctx)
    addFact(ctx, { kind: 'speed', type, value, lookup: lookupFor(ctx.actor, ctx.inst) })
  },
}
