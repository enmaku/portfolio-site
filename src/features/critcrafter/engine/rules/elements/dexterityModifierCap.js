// A limit on the Dexterity modifier in AC that isn't the worn armor's own.
import { inject, injectPredicate } from '../inject.js'
import { test } from '../predicate.js'
import { evaluate } from '../formula.js'

export default {
  priority: () => 100,
  apply({ actor, rule, inst, injection }) {
    const value = evaluate(inject(rule.value, injection), actor.lookup)
    if (value === null) { actor.skip(inst, 'DexterityModifierCap'); return }
    if (test(injectPredicate(rule.predicate, injection), actor.options) === true) actor.dexCaps.push({ value, label: inst.entry.name })
  },
}
