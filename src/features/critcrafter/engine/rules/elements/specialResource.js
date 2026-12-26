// A pool an entry gives: how many, and the level of what they make (versatile vials).
import { addFact, number, cannot } from '../fact.js'

export default {
  priority: () => 100,
  // Its size may follow a skill's rank.
  late: () => true,
  apply(ctx) {
    const { rule, actor } = ctx
    const max = number(rule.max, ctx)
    if (max === null) return cannot(ctx)
    addFact(ctx, { kind: 'resource', slug: rule.slug, max, level: rule.level === undefined ? null : number(rule.level, ctx) })
  },
}
