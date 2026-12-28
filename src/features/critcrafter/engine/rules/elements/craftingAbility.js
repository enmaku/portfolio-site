// A way to make items, with how many at once. ActiveEffectLikes raise the number ("system.crafting.entries.<slug>.maxSlots"),
// so it goes into the actor data before them.
import { addFact, number, cannot } from '../fact.js'

const camel = (slug) => slug.replace(/-(\w)/g, (_, c) => c.toUpperCase())

export default {
  priority: () => 15,
  late: () => true,
  apply(ctx) {
    const { rule, actor, inst } = ctx
    const slug = rule.slug || inst.entry.id.split(':')[1]
    const slots = rule.maxSlots === undefined ? 0 : number(rule.maxSlots, ctx)
    if (slots === null) return cannot(ctx)
    const entry = (actor.data.system.crafting.entries[camel(slug)] ??= {})
    if (slots) entry.maxSlots = Math.max(entry.maxSlots || 0, slots)
    addFact(ctx, { kind: 'crafting', slug, key: camel(slug), isDailyPrep: !!rule.isDailyPrep, craftableItems: rule.craftableItems || [] })
  },
}
