// A change to the Strikes of the weapons and unarmed attacks its definition describes (cold iron fists, a sanctified weapon).
const PROPERTIES = ['traits', 'weapon-traits', 'materials', 'range-increment']

export default {
  apply({ actor, rule, inst }) {
    if (!PROPERTIES.includes(rule.property)) { actor.skip(inst, `AdjustStrike ${rule.property}`); return }
    const property = rule.property === 'weapon-traits' ? 'traits' : rule.property
    const predicate = [...(rule.definition || []), ...(rule.predicate || [])]
    ;(actor.alterations ??= []).push({ itemType: 'weapon', property, mode: rule.mode === 'subtract' ? 'remove' : rule.mode, value: rule.value, predicate, priority: rule.priority, inst })
  },
}
