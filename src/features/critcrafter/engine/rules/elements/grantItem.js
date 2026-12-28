// An entry that comes with another. When the granted entry is the answer to a choice of the same entry, the choice's own
// slot holds it (see choiceSet.js).
import { inject, injectPredicate, injection } from '../inject.js'
import { test } from '../predicate.js'
import { PHASE } from '../../build/levels.js'
import { valueOf } from '../../character.js'
import { handOut } from '../../build/handOut.js'

const camel = (slug) => slug.replace(/-(\w)/g, (_, c) => c.toUpperCase())

const DEPTH = 8 // grants of grants: nothing published goes deeper than three

export default {
  // What a grant says about the entry it brings (an exemplar's ikons are tagged as such) alters that entry.
  apply({ actor, rule, inst, injection }) {
    const id = rule.alterations && inject(rule.uuid, injection)
    if (!id || test(injectPredicate(rule.predicate, injection), actor.options) !== true) return
    for (const a of rule.alterations) (actor.alterations ??= []).push({ ...a, itemId: id.split(':')[1], inst })
  },
  walk({ build, inst, rule }) {
    if (rule.inMemoryOnly && !rule.uuid) return
    const ctx = injection(build, inst)
    const id = inject(rule.uuid, ctx)
    const entry = typeof id === 'string' ? build.book.get(id) : null
    if (!entry) { if (id) build.unmodelled.push({ entry: inst.entry, key: `GrantItem ${id}` }); return }
    if (test(injectPredicate(rule.predicate, ctx), build.options) !== true) {
      // "At 2nd level, you gain Enhanced Familiar": the grant waits for the level its predicate names (sources/later.js).
      if (rule.predicate) (build.later ??= []).push({ inst, rule, id })
      return
    }
    // Foundry gives a second copy (another Additional Lore) unless the rule says not to.
    const once = rule.allowDuplicate === false || (rule.reevaluateOnUpdate && !rule.inMemoryOnly)
    if (once && build.entries.some((e) => e.entry === entry && !e.form)) return
    for (let by = inst; by; by = by.parent) if (by.entry === entry) return // an entry that grants itself
    const slot = Object.values(inst.grantSlots || {}).find((s) => s.entryId === id)
    const base = `granted:${inst.home}:${id.split(':')[1]}`
    const copy = build.entries.filter((e) => e.parent === inst && e.entry === entry && !Object.values(inst.grantSlots || {}).some((s) => s.id === e.home)).length
    const slug = id.split(':')[1]
    ;(inst.itemGrants ??= {})[rule.flag || camel(slug)] = { id: slug }
    for (let by = inst, depth = 0; by; by = by.parent) if (++depth > DEPTH) { build.unmodelled.push({ entry: inst.entry, key: `GrantItem ${id} (too deep)` }); return }
    const home = slot ? slot.id : copy ? `${base}-${copy + 1}` : base
    const preset = Object.fromEntries(Object.entries(rule.preselectChoices || {}).map(([k, v]) => [camel(k), inject(v, ctx) ?? null])) // null: the choice it follows is still open
    build.add(entry, { home, parent: inst, phase: entry.category === 'feat' ? Math.max(inst.phase, PHASE.feats) : inst.phase, selections: valueOf(build.character, home)?.selections, preset })
    if (entry.category === 'background') handOut(build, entry, home, inst.phase)
  },
}
