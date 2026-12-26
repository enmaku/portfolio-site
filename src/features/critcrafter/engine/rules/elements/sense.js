// A sense: darkvision, scent. Those without a range of their own reach as far as sight.
import { inject } from '../inject.js'
import { addFact, number, cannot } from '../fact.js'

export default {
  priority: () => 100,
  apply(ctx) {
    const type = inject(ctx.rule.selector, ctx.injection)
    if (!type) return cannot(ctx)
    const range = ctx.rule.range === undefined ? null : number(ctx.rule.range, ctx)
    addFact(ctx, { kind: 'sense', type, acuity: ctx.rule.acuity || 'precise', range })
  },
}
