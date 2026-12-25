// A proficiency with some weapons or armor only ("the simple and martial weapons of one group"). `definition` says which, as a
// predicate about the item; the rank is a value of its own or that of another category (`sameAs`). numbers/itemRank.js asks them.
import { inject, injectPredicate } from '../inject.js'
import { test } from '../predicate.js'
import { evaluate } from '../formula.js'

export default {
  // Before the elements that raise ranks: some raise the one made here.
  priority: (rule) => rule.priority ?? 9,
  apply({ actor, rule, inst, injection }) {
    if (test(injectPredicate(rule.predicate, injection), actor.options) !== true) return
    const value = rule.sameAs ? 0 : evaluate(inject(rule.value ?? 1, injection), actor.lookup)
    if (value === null) { actor.skip(inst, 'MartialProficiency'); return }
    const kind = rule.kind === 'defense' ? 'defenses' : 'attacks'
    const slug = inject(rule.slug, injection) || inst.entry.id.split(':')[1]
    const group = actor.data.system.proficiencies[kind]
    group[slug] = { ...group[slug], definition: injectPredicate(rule.definition, injection), sameAs: rule.sameAs, maxRank: rule.maxRank }
    actor.raise(`system.proficiencies.${kind}.${slug}.rank`, value, inst)
  },
}
