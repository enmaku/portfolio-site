// What is done to a spellcasting source, by its key: { type, source, … }. Spells are bundle ids.
//   prepare { rank, spell }      put a spell in a slot of that rank: heightened if its own rank is lower, again if it is there
//   unprepare { rank, index }
//   setCantrip { spell, index? } prepare a cantrip, or swap the one at `index`; `spell: null` takes it out
//   learnSpell { spell }         add to the spellbook outside level-up (copied from a scroll, say)
//   forgetSpell { spell }        out of the spellbook, wherever it was learned or prepared
//   useSlots { rank, used }      table state: how many of a rank's slots are spent
import { sourceOf, spellbookOf } from '../casting/casters.js'
import { spellRef } from '../casting/spells.js'
import { MAX_LEVEL } from '../build/levels.js'
import { withSlot } from '../character.js'

function caster(view, key) {
  const found = view.casting.find((c) => c.key === key)
  if (!found) throw new Error(`No spellcasting source "${key}"`)
  return found
}
function spell(view, id) {
  const entry = view.book.get(id)
  if (!entry) throw new Error(`No spell ${id} in the rules`)
  return spellRef(entry)
}

/** The character with its record of a source changed; a record that holds nothing goes. */
function withSource(character, { key, kind, name }, change) {
  const had = sourceOf(character, key)
  const next = change({ key, kind, name, ...had })
  if (next.cantrips && !next.cantrips.length) delete next.cantrips
  if (next.spellbook && !next.spellbook.length) delete next.spellbook
  if (next.prepared) {
    const prepared = Object.fromEntries(Object.entries(next.prepared).filter(([, list]) => list.length))
    if (Object.keys(prepared).length) next.prepared = prepared
    else delete next.prepared
  }
  const holds = Object.keys(next).some((k) => !['key', 'kind', 'name'].includes(k))
  const others = character.spellcasting.sources.filter((s) => s.key !== key)
  const sources = holds ? [...others, next].sort((a, b) => (a.key < b.key ? -1 : 1)) : others
  return { ...character, spellcasting: { ...character.spellcasting, sources } }
}

export function prepare(character, { source, rank, spell: id }, view) {
  const ref = spell(view, id)
  return {
    character: withSource(character, caster(view, source), (s) => ({ ...s, prepared: { ...s.prepared, [rank]: [...(s.prepared?.[rank] || []), ref] } })),
    label: `Prepare ${ref.name} (rank ${rank})`,
  }
}

export function unprepare(character, { source, rank, index }, view) {
  const ref = sourceOf(character, source)?.prepared?.[rank]?.[index]
  if (!ref) return { character, label: '' }
  return {
    character: withSource(character, caster(view, source), (s) => ({ ...s, prepared: { ...s.prepared, [rank]: s.prepared[rank].filter((_, i) => i !== index) } })),
    label: `Unprepare ${ref.name} (rank ${rank})`,
  }
}

export function setCantrip(character, { source, spell: id, index }, view) {
  const from = caster(view, source)
  const list = [...from.cantrips]
  const ref = id && spell(view, id)
  if (ref && list.some((r) => r.id === ref.id)) return { character, label: '' }
  const [gone] = index === undefined ? [] : list.splice(index, 1, ...(ref ? [ref] : []))
  if (ref && index === undefined) list.push(ref)
  return {
    character: withSource(character, from, (s) => ({ ...s, cantrips: list })),
    label: ref ? `Prepare ${ref.name}` : `Unprepare ${gone?.name}`,
  }
}

export function learnSpell(character, { source, spell: id }, view) {
  const ref = spell(view, id)
  if (spellbookOf(character, source, MAX_LEVEL).some((r) => r.id === ref.id)) return { character, label: '' }
  return { character: withSource(character, caster(view, source), (s) => ({ ...s, spellbook: [...(s.spellbook || []), ref] })), label: `Learn ${ref.name}` }
}

export function forgetSpell(character, { source, spell: id }, view) {
  const ref = spellbookOf(character, source, MAX_LEVEL).find((r) => r.id === id)
  if (!ref) return { character, label: '' }
  const without = (list) => list?.filter((r) => r.id !== id)
  let next = withSource(character, caster(view, source), (s) => ({
    ...s, cantrips: without(s.cantrips), spellbook: without(s.spellbook),
    prepared: s.prepared && Object.fromEntries(Object.entries(s.prepared).map(([rank, list]) => [rank, without(list)])),
  }))
  for (const [slot, stored] of Object.entries(next.slots)) {
    if (!slot.startsWith(`spells:${source}:`) || !stored.value.some((r) => r.id === id)) continue
    const value = without(stored.value)
    next = withSlot(next, slot, value.length ? { ...stored, value } : null)
  }
  return { character: next, label: `Forget ${ref.name}` }
}

export function useSlots(character, { source, rank, used }, view) {
  const from = caster(view, source)
  const n = Math.max(0, Math.min(Math.trunc(used) || 0, from.slots[rank] || 0))
  const had = character.table.casting?.[source]
  const slots = { ...had?.slots, [rank]: n }
  if (!n) delete slots[rank]
  return {
    character: { ...character, table: { ...character.table, casting: { ...character.table.casting, [source]: { ...had, slots } } } },
    label: `${from.name} rank ${rank} slots: ${n} used`,
  }
}
