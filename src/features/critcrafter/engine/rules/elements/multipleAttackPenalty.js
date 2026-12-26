// A smaller multiple attack penalty; numbers/stats/strikes.js asks it of each weapon.
import { inject } from '../inject.js'
import { addFact, number, cannot } from '../fact.js'

export default {
  priority: () => 100,
  apply(ctx) {
    const value = number(ctx.rule.value, ctx)
    const selectors = [ctx.rule.selector].flat().map((s) => inject(s, ctx.injection)).filter(Boolean)
    if (value === null || !selectors.length) return cannot(ctx)
    addFact(ctx, { kind: 'map', selectors, value })
  },
}
