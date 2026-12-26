// A roll option an entry sets for good. One the player switches at the table (`toggleable`) stays unknown, so what depends
// on it is listed as situational.
import { inject, injectPredicate, injection } from '../inject.js'
import { test } from '../predicate.js'

export default {
  walk({ build, inst, rule }) {
    if (rule.toggleable || rule.suboptions?.length) return
    if (rule.domain && rule.domain !== 'all') return
    const ctx = injection(build, inst)
    // "feature:{…muse}": the answer is an entry's id here, where Foundry has its slug.
    const option = inject(rule.option, ctx)?.replace(/^(\w+):(\w+:[\w-]+)$/, (all, kind, id) => (build.book.get(id) ? `${kind}:${id.split(':')[1]}` : all))
    if (option && test(injectPredicate(rule.predicate, ctx), build.options.with([], build.elsewhere(inst))) === true) build.gain(option, inst)
  },
}
