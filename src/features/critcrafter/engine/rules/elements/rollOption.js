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
    if (!option || test(injectPredicate(rule.predicate, ctx), build.options.with([], build.elsewhere(inst))) !== true) return
    build.gain(option, inst)
    // One that waits for something is read by the entry's other rule elements: the numbers are worked out again.
    if (rule.predicate) build.changed()
    // A counted option also says which copy of the entry this is, to its own choices ("tactical-excellence:2").
    if (rule.count) (inst.counted ??= []).push(`${option}:${build.entries.filter((e) => e.entry === inst.entry).length}`)
  },
}
