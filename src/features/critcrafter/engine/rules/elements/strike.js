// An unarmed attack an entry gives (claws, a tail): a Strike like a weapon's, without being an item the character owns.
import { inject, injectPredicate } from '../inject.js'
import { test } from '../predicate.js'
import { optionLabel } from '../../text/labels.js'

export default {
  apply({ actor, rule, inst, injection }) {
    const holds = test(injectPredicate(rule.predicate, injection), actor.options)
    if (holds === false) return
    const slug = inject(rule.slug, injection) || inst.entry.id.split(':')[1]
    const name = rule.label ? optionLabel(rule.label, slug) : inst.entry.name
    const uid = `${inst.entry.id.split(':')[1]}:${slug}`
    const base = rule.damage?.base || {}
    ;(actor.strikes ??= new Map()).set(uid, {
      uid, kind: 'weapon', carried: true, held: 0, grip: 1, name, nickname: '', granted: inst.entry.id,
      // Null: the build can't say when it is there (while raging, while transformed).
      situational: holds === null,
      entry: {
        id: `equipment:${slug}`, name, category: 'equipment', foundry: { type: 'weapon' },
        system: {
          category: rule.category || 'unarmed', group: rule.group, baseItem: rule.baseType ?? null, level: { value: 0 }, range: rule.range?.increment ?? null,
          damage: { dice: base.dice || 0, die: base.die, damageType: base.damageType }, traits: { value: rule.traits || [] },
        },
      },
    })
  },
}
