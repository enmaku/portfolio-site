// A statistic of the entry's own, extended from a class DC: the kineticist's impulse attack (numbers/stats/statistics.js).
import { injectPredicate } from '../inject.js'
import { addFact, cannot } from '../fact.js'
import { optionLabel } from '../../text/labels.js'

export default {
  priority: (rule) => rule.priority ?? 100,
  apply(ctx) {
    const { rule, inst, actor, injection } = ctx
    if (!rule.extends) return cannot(ctx)
    addFact(ctx, {
      kind: 'statistic', slug: rule.slug, extends: rule.extends, attribute: rule.attribute || null,
      label: rule.label ? optionLabel(rule.label) : inst.entry.name,
      attack: rule.type === 'attack-roll' || !!rule.itemCasting,
      casting: rule.itemCasting ? { tradition: rule.itemCasting.tradition || null, predicate: injectPredicate(rule.itemCasting.predicate, injection) } : null,
    })
  },
}
