// Immunities, weaknesses and resistances: one fact per damage type named.
import { inject } from './inject.js'
import { addFact, cannot, number } from './fact.js'
import { words } from '../text/labels.js'

export const iwr = (kind, key) => ({
  priority: (rule) => rule.priority ?? 100,
  apply(ctx) {
    const { rule, injection } = ctx
    const types = [rule.type].flat().map((t) => inject(t, injection)).filter(Boolean)
    if (!types.length) return cannot(ctx, key)
    const value = kind === 'immunity' || rule.mode === 'remove' ? null : number(rule.value, ctx)
    if (value === null && kind !== 'immunity' && rule.mode !== 'remove') return cannot(ctx, key)
    const exceptions = (rule.exceptions || []).map((x) => (typeof x === 'string' ? x : words(x.label.split('.').pop())))
    for (const type of types) addFact(ctx, { kind, type, value: value === null ? null : Math.floor(value), ...(rule.mode === 'remove' ? { remove: true } : {}), ...(exceptions.length ? { exceptions } : {}) })
  },
})
