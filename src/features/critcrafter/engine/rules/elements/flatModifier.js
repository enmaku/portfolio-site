// A bonus or penalty to the statistics its selector names. What its predicate asks about the moment (an action, a target,
// a toggle) can't be answered by a build: it is kept as situational.
import { inject, injectPredicate } from '../inject.js'
import { evaluate } from '../formula.js'
import { cannot, lookupFor } from '../fact.js'
import { optionLabel } from '../../text/labels.js'

const slugOf = (text) => text.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

export default {
  priority: () => 100,
  apply(ctx) {
    const { actor, rule, inst, injection } = ctx
    const formula = inject(rule.value, injection)
    // An attribute in place of the usual one has no value of its own.
    let value = rule.type === 'ability' && rule.value === undefined ? actor.attributes[rule.ability]?.modifier ?? null : evaluate(formula, lookupFor(actor, inst))
    // A proficiency bonus built from the level (Untrained Improvisation) loses it under Proficiency without Level. What is
    // left can be 0 and still has to replace the untrained penalty.
    const levelless = actor.levelless && rule.type === 'proficiency' && value !== null && /@actor\.level/.test(formula)
    if (levelless) value -= actor.level
    // A formula about the weapon is worked out for each Strike.
    const perWeapon = value === null && /@weapon\./.test(formula ?? '')
    if (value === null && !perWeapon) { cannot(ctx); return }
    let type = rule.type || 'untyped'
    if (actor.abp && type === 'item' && value >= 0) {
      // Automatic bonus progression (GM Core p. 83): a rune turned into an item bonus is a potency bonus, and items give no item
      // bonuses of their own.
      if (/\.runes\./.test(rule.value)) type = 'potency'
      else if (inst.uid) return
    }
    const { name } = inst.entry
    const keyed = /^PF2E\./.test(rule.label)
    const label = rule.label && !keyed ? inject(rule.label, injection) || name : name
    const selectors = [rule.selector].flat().map((s) => inject(s, injection)).filter(Boolean)
    if (!selectors.length) { cannot(ctx); return }
    actor.modifiers.push({
      selectors,
      slug: rule.slug || slugOf(label), type, value, predicate: injectPredicate(rule.predicate, injection),
      ...(rule.tags ? { tags: rule.tags } : {}), ...(perWeapon ? { formula } : {}), ...(levelless ? { keepZero: true } : {}), ...(rule.ability ? { ability: rule.ability } : {}),
      ...(rule.damageType ? { damageType: inject(rule.damageType, injection) } : {}), ...(['persistent', 'splash'].includes(rule.damageCategory) ? { category: rule.damageCategory } : {}), ...(rule.critical ? { critical: true } : {}),
      label, ...(JSON.stringify(rule).includes('condition:cursebound') || String(rule.value).includes('conditions.cursebound') ? { cursed: true } : {}), note: keyed ? optionLabel(rule.label) : undefined, entry: inst.entry.id,
    })
  },
}
