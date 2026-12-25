// Traits an entry gives the character (a versatile heritage's, for example).
import { injectPredicate } from '../inject.js'
import { test } from '../predicate.js'

export default {
  apply({ actor, rule, injection }) {
    if (test(injectPredicate(rule.predicate, injection), actor.options) !== true) return
    for (const t of rule.add || []) actor.traits.add(t)
    for (const t of rule.remove || []) actor.traits.delete(t)
  },
}
