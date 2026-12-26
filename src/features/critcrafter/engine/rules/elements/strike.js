// An unarmed attack an entry gives (claws, a tail): a Strike like a weapon's, without being an item the character owns.
import { inject, injectPredicate } from '../inject.js'
import { test } from '../predicate.js'
import { optionLabel } from '../../text/labels.js'

// `fist: true` asks for the ordinary fist (Player Core, "Unarmed Attacks").
const FIST = { slug: 'fist', label: 'Fist', group: 'brawling', traits: ['agile', 'finesse', 'nonlethal', 'unarmed'], damage: { base: { dice: 1, die: 'd4', damageType: 'bludgeoning' } } }

export default {
  apply({ actor, rule: given, inst, injection }) {
    const rule = given.fist ? { ...FIST, ...given } : given
    const holds = test(injectPredicate(rule.predicate, injection), actor.options)
    if (holds === false) return
    const slug = inject(rule.slug, injection) || inst.entry.id.split(':')[1]
    const name = rule.label ? optionLabel(rule.label, slug) : inst.entry.name
    // Its stat keys are "strike:unarmed:<slug>" (engine/statKeys.js). Two entries with an attack of one name are told apart.
    const attacks = (actor.strikes ??= new Map())
    const taken = attacks.get(`unarmed:${slug}`)
    const uid = taken && taken.granted !== inst.entry.id ? `unarmed:${inst.entry.id.split(':')[1]}-${slug}` : `unarmed:${slug}`
    const base = rule.damage?.base || {}
    attacks.set(uid, {
      uid, kind: 'weapon', carried: true, held: 0, grip: 1, name, nickname: '', granted: inst.entry.id,
      // Null: the build can't say when it is there (while raging, while transformed).
      situational: holds === null,
      entry: {
        id: `equipment:${slug}`, name, category: 'equipment',
        foundry: { type: 'weapon' },
        givenBy: inst.entry.id.split(':')[1], // Foundry names such an attack by its giver ("item:id:…")
        system: {
          category: rule.category || 'unarmed', group: rule.group, baseItem: rule.baseType ?? null, level: { value: 0 }, range: rule.range?.increment ?? null,
          damage: { dice: base.dice || 0, die: base.die, damageType: base.damageType }, traits: { value: rule.traits || [] },
        },
      },
    })
  },
}
