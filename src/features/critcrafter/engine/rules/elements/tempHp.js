// Temporary Hit Points an entry gives.
import { addFact, number, cannot } from '../fact.js'

export default {
  priority: () => 100,
  apply(ctx) {
    const value = number(ctx.rule.value, ctx)
    if (value === null) return cannot(ctx)
    addFact(ctx, { kind: 'tempHp', value })
  },
}
