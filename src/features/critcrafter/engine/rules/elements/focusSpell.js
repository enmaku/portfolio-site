// A focus spell a class feature or feat gives (our own element, written into the entries by the hand-authored corrections:
// Foundry only links the spell in the text). `as` names the source in the focus table, whose tradition, attribute and
// proficiency the spell goes by. The spell is `uuid`, or the one a row of the table names: `from` is the kind of row
// ("sorcerer-bloodline", "domain") and `step` which of its spells ("initial", "advanced", "greater"); a domain row is named
// by `domain`, the others by the character's own bloodline, mystery, school, study, order or fascination.
import { inject, injectPredicate } from '../inject.js'
import { addFact } from '../fact.js'
import { test } from '../predicate.js'
import { fromDedication } from '../../prerequisites/dedication.js'

export default {
  priority: () => 100,
  apply(ctx) {
    const { rule, injection, inst } = ctx
    if (fromDedication(inst)) return
    if (test(injectPredicate(rule.predicate, injection), ctx.actor.options) !== true) return
    const spell = rule.uuid ? inject(rule.uuid, injection) : null
    const domain = rule.domain ? inject(rule.domain, injection) : null
    if (rule.uuid ? !spell : rule.domain && !domain) return // the choice's own step asks for it
    const had = rule.step === 'initial' && domain ? ctx.actor?.data.system.details.deities?.initialDomains : null
    if (had && !had.includes(domain)) had.push(domain)
    addFact(ctx, { kind: 'focus', as: rule.as, spell: spell && (spell.includes(':') ? spell : `spell:${spell}`), line: rule.from || null, step: rule.step || null, domain })
  },
}
