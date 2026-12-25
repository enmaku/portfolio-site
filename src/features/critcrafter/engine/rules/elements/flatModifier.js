// A bonus or penalty to the statistics its selector names. What its predicate asks about the moment (an action, a target,
// a toggle) can't be answered by a build: it is kept as situational.
import { inject, injectPredicate } from '../inject.js'
import { evaluate } from '../formula.js'
import { optionLabel } from '../../text/labels.js'

export default {
  priority: () => 100,
  apply({ actor, rule, inst, injection }) {
    const value = evaluate(inject(rule.value, injection), actor.lookup)
    if (value === null) { actor.skip(inst, 'FlatModifier'); return }
    actor.modifiers.push({
      selectors: [rule.selector].flat().map((s) => inject(s, injection)).filter(Boolean),
      type: rule.type || 'untyped', value, predicate: injectPredicate(rule.predicate, injection),
      label: rule.label && !/^PF2E\./.test(rule.label) ? inject(rule.label, injection) || inst.entry.name : inst.entry.name,
      note: rule.label && /^PF2E\./.test(rule.label) ? optionLabel(rule.label) : undefined, entry: inst.entry.id,
    })
  },
}
