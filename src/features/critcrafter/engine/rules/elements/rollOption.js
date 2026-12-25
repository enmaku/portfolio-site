// A roll option an entry sets for good. One the player switches at the table (`toggleable`) stays unknown, so what depends
// on it is listed as situational.
import { inject, injectPredicate, injection } from '../inject.js'
import { test } from '../predicate.js'

export default {
  walk({ build, inst, rule }) {
    if (rule.toggleable || rule.suboptions?.length) return
    if (rule.domain && rule.domain !== 'all') return
    const ctx = injection(build, inst)
    const option = inject(rule.option, ctx)
    if (option && test(injectPredicate(rule.predicate, ctx), build.options) === true) build.options.add(option)
  },
}
