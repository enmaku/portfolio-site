// A proficiency with some weapons or armor only ("the simple and martial weapons of one group"). `definition` says which, as a
// predicate about the item; the rank is a value of its own or that of another category (`sameAs`). numbers/itemRank.js asks them.
import { inject, injectPredicate } from '../inject.js'
import { cannot, holds, lookupFor } from '../fact.js'
import { evaluate } from '../formula.js'

export default {
  // Before the elements that raise ranks: some raise the one made here.
  priority: (rule) => rule.priority ?? 9,
  apply(ctx) {
    const { actor, rule, inst, injection } = ctx
    if (!holds(ctx, `Proficiency: ${inst.entry.name}`)) return
    const value = rule.sameAs ? 0 : evaluate(inject(rule.value ?? 1, injection), lookupFor(actor, inst))
    if (value === null) { cannot(ctx); return }
    const kind = rule.kind === 'defense' ? 'defenses' : 'attacks'
    const slug = inject(rule.slug, injection) || inst.entry.id.split(':')[1]
    const group = actor.data.system.proficiencies[kind]
    group[slug] = { ...group[slug], definition: injectPredicate(rule.definition, injection), sameAs: rule.sameAs, maxRank: rule.maxRank }
    actor.raise(`system.proficiencies.${kind}.${slug}.rank`, value, inst)
  },
}
