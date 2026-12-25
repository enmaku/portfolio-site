// An entry that comes with another. When the granted entry is the answer to a choice of the same entry, the choice's own
// slot holds it (see choiceSet.js).
import { inject, injectPredicate, injection } from '../inject.js'
import { test } from '../predicate.js'
import { PHASE } from '../../build/levels.js'
import { valueOf } from '../../character.js'

const camel = (slug) => slug.replace(/-(\w)/g, (_, c) => c.toUpperCase())

export default {
  walk({ build, inst, rule }) {
    if (rule.inMemoryOnly && !rule.uuid) return
    const ctx = injection(build, inst)
    const id = inject(rule.uuid, ctx)
    const entry = typeof id === 'string' ? build.book.get(id) : null
    if (!entry) { if (id) build.unmodelled.push({ entry: inst.entry, key: `GrantItem ${id}` }); return }
    if (test(injectPredicate(rule.predicate, ctx), build.options) !== true) return
    // Foundry skips a second copy unless the rule allows it.
    if (!rule.allowDuplicate && build.entries.some((e) => e.entry === entry)) return
    const slot = Object.values(inst.grantSlots || {}).find((s) => s.entryId === id)
    const home = slot ? slot.id : `granted:${inst.home}:${id.split(':')[1]}`
    const preset = Object.fromEntries(Object.entries(rule.preselectChoices || {}).map(([k, v]) => [camel(k), inject(v, ctx) ?? null])) // null: the choice it follows is still open
    build.add(entry, { home, parent: inst, phase: entry.category === 'feat' ? Math.max(inst.phase, PHASE.feats) : inst.phase, selections: valueOf(build.character, home)?.selections, preset })
  },
}
