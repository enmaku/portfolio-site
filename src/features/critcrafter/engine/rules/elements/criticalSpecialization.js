// Access to critical specialization effects with the weapons the predicate names. The Strikes show the effect of the weapon's group
// (table:critical-specializations).
import { addFact, cannot } from '../fact.js'

export default {
  // After the flags its predicate may name (a thaumaturge's weapon implement).
  priority: () => 60,
  apply(ctx) {
    // One that words its own effect isn't read yet.
    if (ctx.rule.text || ctx.rule.alternate) cannot(ctx)
    else addFact(ctx, { kind: 'critical' })
  },
}
