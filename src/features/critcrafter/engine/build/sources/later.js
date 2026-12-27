// A grant whose predicate waits for a later level, on a feature that came at an earlier one: the shaman's Enhanced Familiar at
// 2nd and Incredible Familiar at 9th, from a 1st-level practice. The rule element leaves it with the build (see
// rules/elements/grantItem.js); here it is handed out at the level the predicate first holds, like a feature of that level.
import { inject, injectPredicate, injection } from '../../rules/inject.js'
import { test } from '../../rules/predicate.js'
import { handOut } from '../handOut.js'
import { valueOf } from '../../character.js'

export default function later(build) {
  if (!build.later?.length) return
  for (const waiting of [...build.later]) {
    const { inst, rule, id } = waiting
    if (waiting.given) continue
    const ctx = injection(build, inst)
    if (test(injectPredicate(rule.predicate, ctx), build.options) !== true) continue
    const entry = build.book.get(id)
    if (!entry || build.entries.some((e) => e.parent === inst && e.entry === entry && !e.form)) { waiting.given = true; continue }
    const home = `granted:${inst.home}:${id.split(':')[1]}`
    const preset = Object.fromEntries(Object.entries(rule.preselectChoices || {}).map(([k, v]) => [k, inject(v, ctx) ?? null]))
    build.add(entry, { home, parent: inst, selections: valueOf(build.character, home)?.selections, preset })
    if (entry.category === 'background') handOut(build, entry, home, inst.phase)
    waiting.given = true
  }
}
