// The character's size, and the reach that goes with a bigger one.
import { inject } from '../inject.js'
import { holds, cannot } from '../fact.js'

const SIZE = { tiny: 'tiny', sm: 'sm', small: 'sm', med: 'med', medium: 'med', lg: 'lg', large: 'lg', huge: 'huge', grg: 'grg', gargantuan: 'grg' }

export default {
  priority: (rule) => rule.priority ?? 50,
  apply(ctx) {
    const size = SIZE[inject(ctx.rule.value, ctx.injection)]
    if (!size) return cannot(ctx)
    const what = `Size ${size}`
    if (!holds(ctx, what)) return
    ctx.actor.size = size
    const { reach } = ctx.rule
    const at = ctx.actor.data.system.attributes.reach
    if (reach?.override !== undefined) at.base = reach.override
    if (reach?.add !== undefined) at.base += reach.add
    if (reach?.upgrade !== undefined) at.base = Math.max(at.base, reach.upgrade)
    // Only a Tiny creature has no reach: a heritage that makes it bigger gives the usual 5 feet.
    if (size !== 'tiny' && at.base === 0) at.base = 5
  },
}
