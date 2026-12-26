// A limit on the Dexterity modifier in AC that isn't the worn armor's own.
import { holds, number, cannot } from '../fact.js'

export default {
  priority: () => 100,
  apply(ctx) {
    const { actor, inst } = ctx
    const value = number(ctx.rule.value, ctx)
    if (value === null) { cannot(ctx); return }
    if (holds(ctx, `Dexterity cap to AC ${value}`)) actor.dexCaps.push({ value, label: inst.entry.name })
  },
}
