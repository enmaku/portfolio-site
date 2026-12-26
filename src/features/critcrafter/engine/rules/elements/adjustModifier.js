// A change to the modifiers of one slug that other elements give: weapon specialization that grows with the rank, then doubles.
// One without a slug would change the engine's own lines (an attribute, a proficiency): not understood yet.
import { inject, injectPredicate } from '../inject.js'
import { evaluate } from '../formula.js'

const ORDER = { multiply: 10, add: 20, subtract: 20, downgrade: 30, upgrade: 40, override: 50 }
const MODES = {
  multiply: (now, by) => Math.trunc(now * by), add: (now, by) => now + by, subtract: (now, by) => now - by,
  downgrade: (now, to) => Math.min(now, to), upgrade: (now, to) => Math.max(now, to), override: (now, to) => to,
}

export default {
  priority: () => 100,
  apply({ actor, rule, inst, injection }) {
    const value = evaluate(inject(rule.value, injection), actor.lookup)
    const change = MODES[rule.mode]
    const selectors = [rule.selectors ?? rule.selector ?? []].flat().map((s) => inject(s, injection)).filter(Boolean)
    if (!rule.slug || !change || value === null) { actor.skip(inst, 'AdjustModifier'); return }
    actor.adjustments.push({ slug: rule.slug, selectors, change: (now) => change(now, value), order: rule.priority ?? ORDER[rule.mode], predicate: injectPredicate(rule.predicate, injection), label: rule.relabel ? inst.entry.name : null, source: inst.entry.name })
  },
}
