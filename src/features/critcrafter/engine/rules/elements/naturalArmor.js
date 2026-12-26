// Armor that is part of the body (coral plates, a surki's carapace): always worn, in place of any other. Our own element,
// written by the hand-authored corrections.
import { optionLabel } from '../../text/labels.js'

export default {
  apply({ actor, rule, inst }) {
    const slug = inst.entry.id.split(':')[1]
    const name = optionLabel(rule.label, slug)
    const { category, group, acBonus, dexCap, checkPenalty, speedPenalty, strength, traits } = rule
    actor.naturalArmor = {
      uid: `natural:${slug}`, kind: 'armor', natural: true, carried: true, worn: true, held: 0, name, nickname: '', granted: inst.entry.id,
      entry: {
        id: `equipment:${slug}`, name, category: 'equipment', foundry: { type: 'armor' },
        system: { category, group, acBonus, dexCap, checkPenalty, speedPenalty, strength, baseItem: null, level: { value: 0 }, traits: { value: traits } },
      },
    }
  },
}
