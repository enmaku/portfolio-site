// What is done to a spellcasting source, by its key: { type, source, … }. Spells are bundle ids.
//   prepare { rank, spell }      put a spell in a slot of that rank: heightened if its own rank is lower, again if it is there
//   unprepare { rank, index }
//   setCantrip { spell, index? } prepare a cantrip, or swap the one at `index`; `spell: null` takes it out
//   learnSpell { spell, rank? }  add to the spellbook outside level-up (copied from a scroll, say), or to the repertoire
//                                at `rank` (the spell's own when left out)
//   forgetSpell { spell, rank? } out of the spellbook, wherever it was learned or prepared; out of the repertoire at `rank`
//   swapSpell { spell, rank?, to }         one known spell for another, in the place (and level step) of the first
//   setSignature { spell, rank, on }       star a spell of the repertoire at a rank, or take the star off
//   useSlots { rank, used }      table state: how many of a rank's slots are spent
import { sourceOf, spellbookOf, repertoireOf, stepsOf, knownRank, wantedAt, castersOf } from '../casting/casters.js'
import { spellRef, spellRank } from '../casting/spells.js'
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
  for (const byRank of ['repertoire', 'signature']) {
    if (!next[byRank]) continue
    const kept = Object.fromEntries(Object.entries(next[byRank]).filter(([, list]) => list.length))
    if (Object.keys(kept).length) next[byRank] = kept
    else delete next[byRank]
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

/** A repertoire ref: `rank` is kept only when it is above the spell's own. */
const at = (view, ref, rank) => (rank > spellRank(view.book.get(ref.id)) && spellRank(view.book.get(ref.id)) ? { ...ref, rank } : ref)
const rankOf = (view, id, rank) => knownRank(view.book, { id, rank })

/** Every spell of the repertoire, those of levels planned ahead too. */
const planned = (character, view, key) => repertoireOf(view.book, character, castersOf(view.build, view.level).find((c) => c.key === key), MAX_LEVEL)

function addKnown(character, from, ref, rank) {
  if (!rank) return withSource(character, from, (s) => ({ ...s, cantrips: [...(s.cantrips || []), ref] }))
  return withSource(character, from, (s) => ({ ...s, repertoire: { ...s.repertoire, [rank]: [...(s.repertoire?.[rank] || []), ref] } }))
}

/** Change, in the steps and the record alike, the ref of a spell known at a rank; `change` returns null to drop it. */
function editKnown(character, view, from, id, rank, change) {
  const edit = (list, fallback) => list.flatMap((r) => (r.id === id && knownRank(view.book, r, fallback) === rank ? [change(r)].filter(Boolean) : [r]))
  let next = withSource(character, from, (s) => ({
    ...s, cantrips: s.cantrips && edit(s.cantrips, 0),
    repertoire: s.repertoire && { ...s.repertoire, ...(rank && s.repertoire[rank] && { [rank]: edit(s.repertoire[rank], rank) }) },
  }))
  for (const [slot, stored] of stepsOf(character, from.key, MAX_LEVEL)) {
    const value = edit(stored.value, wantedAt(castersOf(view.build, view.level).find((c) => c.key === from.key), stored.level).cap)
    if (value.length !== stored.value.length || value.some((r, i) => r !== stored.value[i])) next = withSlot(next, slot, value.length ? { ...stored, value } : null)
  }
  return next
}

/** A signature mark moved to another spell, or taken off (`to` null). */
function reSign(character, from, rank, id, to) {
  if (!sourceOf(character, from.key)?.signature?.[rank]?.includes(id)) return character
  return withSource(character, from, (s) => ({ ...s, signature: { ...s.signature, [rank]: s.signature[rank].flatMap((x) => (x === id ? (to ? [to] : []) : [x])) } }))
}

export function learnSpell(character, { source, spell: id, rank }, view) {
  const ref = spell(view, id)
  const from = caster(view, source)
  if (from.type === 'spontaneous') {
    const known = rankOf(view, id, rank)
    if (planned(character, view, source).some((r) => r.id === id && r.rank === known)) return { character, label: '' }
    return { character: addKnown(character, from, at(view, ref, known), known), label: `Learn ${ref.name}${known ? ` (rank ${known})` : ''}` }
  }
  if (spellbookOf(character, source, MAX_LEVEL).some((r) => r.id === ref.id)) return { character, label: '' }
  return { character: withSource(character, caster(view, source), (s) => ({ ...s, spellbook: [...(s.spellbook || []), ref] })), label: `Learn ${ref.name}` }
}

export function swapSpell(character, { source, spell: id, rank, to }, view) {
  const from = caster(view, source)
  const known = rankOf(view, id, rank)
  const old = planned(character, view, source).find((r) => r.id === id && r.rank === known && r.from !== 'granted')
  const ref = spell(view, to)
  if (!old || planned(character, view, source).some((r) => r.id === to && r.rank === known)) return { character, label: '' }
  const next = editKnown(character, view, from, id, known, () => at(view, ref, known))
  return { character: reSign(next, from, known, id, to), label: `Swap ${old.name} for ${ref.name}` }
}

/** A star of an archetype's few: with none spare, the earliest mark (of that rank, else of any) moves here. */
function starOneOf(character, from, rank, id) {
  const marks = Object.entries(sourceOf(character, from.key)?.signature || {}).flatMap(([r, ids]) => ids.map((x) => [r, x]))
  const drop = marks.length < from.signing.total ? null : marks.find(([r]) => r === String(rank)) || marks[0]
  return withSource(character, from, (s) => {
    const signature = { ...s.signature }
    if (drop) signature[drop[0]] = signature[drop[0]].filter((x) => x !== drop[1])
    signature[rank] = [...(signature[rank] || []), id]
    return { ...s, signature }
  })
}

export function setSignature(character, { source, spell: id, rank, on }, view) {
  const from = caster(view, source)
  const ref = spell(view, id)
  const had = sourceOf(character, source)?.signature || {}
  const list = had[rank] || []
  if (on === list.includes(id)) return { character, label: '' }
  let next
  if (!on) next = list.filter((x) => x !== id)
  else if (from.signing?.total) return { character: starOneOf(character, from, rank, id), label: `Make ${ref.name} a rank ${rank} signature spell` }
  else {
    // A second star in a rank takes a spare extra of a feat; otherwise it moves the rank's star.
    const spare = (from.signing?.extra || 0) - Object.values(had).reduce((sum, ids) => sum + Math.max(0, ids.length - 1), 0)
    const low = spellRank(view.book.get(id)) <= (from.signing?.maxRank || 0)
    next = !list.length || (spare > 0 && low) ? [...list, id] : [...list.slice(0, -1), id]
  }
  return {
    character: withSource(character, from, (s) => ({ ...s, signature: { ...s.signature, [rank]: next } })),
    label: `${on ? 'Make' : 'Unmake'} ${ref.name} a rank ${rank} signature spell`,
  }
}

export function forgetSpell(character, { source, spell: id, rank }, view) {
  if (caster(view, source).type === 'spontaneous') {
    const known = rankOf(view, id, rank)
    const old = planned(character, view, source).find((r) => r.id === id && r.rank === known && r.from !== 'granted')
    if (!old) return { character, label: '' }
    const from = caster(view, source)
    const next = editKnown(character, view, from, id, known, () => null)
    return { character: reSign(next, from, known, id, null), label: `Forget ${old.name}` }
  }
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
