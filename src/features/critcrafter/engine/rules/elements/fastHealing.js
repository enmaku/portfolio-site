// Fast healing or regeneration.
import { addFact, number, cannot } from '../fact.js'

export default {
  priority: () => 100,
  apply(ctx) {
    const value = number(ctx.rule.value, ctx)
    if (value === null) return cannot(ctx)
    addFact(ctx, { kind: 'fastHealing', value, type: ctx.rule.type || 'fast-healing' })
  },
}
