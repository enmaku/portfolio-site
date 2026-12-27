// The spells one level adds to a source: a list of refs { id, name, rank? }. A spontaneous caster knows a spell at a rank, so
// `rank` is set when that is above the spell's own, and one spell can be known at several ranks.
import { wantedAt, sourceOf, repertoireOf, spellbookOf } from '../../casting/casters.js'
import { spellRank, traditionsOf, isFocus, spellRef } from '../../casting/spells.js'
import { MAX_LEVEL } from '../levels.js'

const onCurriculum = (caster, id) => Object.values(caster.curriculum || {}).some((ids) => ids.includes(id))
const spontaneous = (slot) => slot.caster.type === 'spontaneous'
/** The rank this step learns a spell at: its own, or the level's highest when that is higher. */
const learnedAt = (entry, cap) => (spellRank(entry) ? Math.max(spellRank(entry), cap) : 0)
/** The rank picks of a step are heightened to: none when the step's spells are of different ranks. */
const heightenTo = ({ cap, mixed }) => (mixed ? 0 : cap)
const open = (caster, id) => onCurriculum(caster, id) || !!caster.also?.includes(id)

/** How many of the picks are cantrips, other spells, and curriculum spells among those others. */
function counted(build, caster, value) {
  const found = (value || []).map((r) => build.book.get(r.id)).filter(Boolean)
  const ranked = found.filter((e) => spellRank(e) > 0)
  return { cantrips: found.length - ranked.length, ranked: ranked.length, curriculum: ranked.filter((e) => onCurriculum(caster, e.id)).length }
}

/** Where else the character already has a spell of this source: the level of another step, 'added' or 'granted'. Keyed by
 * the spell's id, and for a repertoire by the rank too. */
function elsewhere(build, slot) {
  const out = new Map()
  if (spontaneous(slot)) {
    const slots = { ...build.character.slots }
    delete slots[slot.id]
    for (const r of repertoireOf(build.book, { ...build.character, slots }, slot.caster, MAX_LEVEL)) out.set(`${r.id}@${r.rank}`, r.from === 'step' ? r.level : r.from)
    return out
  }
  for (const [id, stored] of Object.entries(build.character.slots)) {
    if (id !== slot.id && id.startsWith(`spells:${slot.source}:`)) for (const r of stored.value) out.set(r.id, stored.level)
  }
  for (const r of sourceOf(build.character, slot.source)?.spellbook || []) out.set(r.id, 'added')
  for (const id of slot.caster.taught || []) out.set(id, 'taught')
  return out
}
const knownKey = (slot, entry, ref, cap) => (spontaneous(slot) ? `${entry.id}@${spellRank(entry) ? ref?.rank ?? learnedAt(entry, cap) : 0}` : entry.id)

/** Where a spell is already known, if this step is no place to learn it again: { why }, or null. */
function taken(known, slot, key) {
  const at = known.get(key)
  if (at === 'granted') return 'your bloodline already grants it'
  if (at === 'taught') return slot.caster.taughtNote || 'your familiar knows it already'
  if (at === 'added' && spontaneous(slot)) return 'already in your repertoire'
  return typeof at === 'number' && at < slot.level ? `already learned at level ${at}` : null
}

/** What is against one spell in a step, or null. */
function against(entry, slot, cap) {
  const { tradition } = slot.caster
  const rank = spellRank(entry)
  if (isFocus(entry)) return { code: 'focus', why: 'a focus spell, granted by a feature' }
  // A sorcerer without a bloodline has no tradition yet.
  if (tradition && !traditionsOf(entry).includes(tradition) && !open(slot.caster, entry.id)) return { code: 'tradition', why: `not on the ${tradition} list` }
  if (rank > cap) return { code: 'rank', why: `rank ${rank}, above rank ${cap}` }
  return null
}

// A step that picks out of the spellbook (a makeshift staff, Spell Mastery): the table's `pick` says how many cantrips and
// spells, up to what rank, and whether each spell is of another rank.
const pickWant = ({ pick }) => ({ cantrips: pick.cantrips || 0, spells: pick.spells || 0, curriculum: 0, cap: pick.maxRank })
const bookOf = (build, slot) => spellbookOf(build.character, slot.source, MAX_LEVEL).map((r) => build.book.get(r.id)).filter(Boolean)
const wantOf = (slot) => (slot.pick ? pickWant(slot) : wantedAt(slot.caster, slot.level))

function pickProblems(build, slot, value) {
  const inBook = new Set(bookOf(build, slot).map((e) => e.id))
  const ranks = new Set()
  return (value || []).flatMap((ref) => {
    const entry = build.book.get(ref.id)
    const rank = entry ? spellRank(entry) : 0
    const why = !entry ? 'not in the rules data any more' : !inBook.has(ref.id) ? 'not in your spellbook'
      : rank > slot.pick.maxRank ? `rank ${rank}, above rank ${slot.pick.maxRank}` : slot.pick.distinct && ranks.has(rank) ? `a second spell of rank ${rank}` : ''
    ranks.add(rank)
    return why ? [{ code: `pick:${ref.id}`, ok: false, text: ref.name, why }] : []
  })
}

function pickChoice(build, slot) {
  const want = pickWant(slot)
  const options = bookOf(build, slot)
    .filter((e) => spellRank(e) <= want.cap && (spellRank(e) > 0 ? want.spells : want.cantrips))
    .map((entry) => ({ id: entry.id, name: entry.name, entry, rank: spellRank(entry), curriculum: false, known: null, status: 'ok', why: '' }))
  return { ...want, type: slot.caster.type, count: want.cantrips + want.spells, options, pick: { distinct: !!slot.pick.distinct, note: slot.pick.note } }
}

export default {
  store(value, { build, slot }) {
    const ids = [...new Set((value || []).map((v) => (typeof v === 'string' ? v : v.id)))]
    const cap = heightenTo(wantOf(slot))
    const refs = ids.map((id) => {
      const entry = build.book.get(id)
      const kept = value.find((v) => v.id === id)
      if (!entry) {
        if (!kept) throw new Error(`${slot.id}: no spell ${id} in the rules`)
        return { id, name: kept.name, ...(kept.rank && { rank: kept.rank }) }
      }
      const ref = spellRef(entry)
      if (spontaneous(slot) && learnedAt(entry, cap) > spellRank(entry)) ref.rank = learnedAt(entry, cap)
      return ref
    })
    return refs.length ? refs : undefined
  },
  text: ({ value }) => (value || []).map((r) => (r.rank ? `${r.name} (rank ${r.rank})` : r.name)).join(', '),
  filled({ build, slot, value }) {
    const want = wantOf(slot)
    const got = counted(build, slot.caster, value)
    return got.cantrips >= want.cantrips && got.ranked >= want.spells + want.curriculum && got.curriculum >= want.curriculum
  },
  problems({ build, slot, value }) {
    if (slot.pick) return pickProblems(build, slot, value)
    const want = wantedAt(slot.caster, slot.level)
    const { cap } = want
    const known = elsewhere(build, slot)
    return (value || []).flatMap((ref) => {
      const entry = build.book.get(ref.id)
      if (!entry) return [{ code: 'unresolved', ok: false, text: ref.name, why: 'not in the rules data any more' }]
      const again = taken(known, slot, knownKey(slot, entry, ref, heightenTo(want)))
      const found = against(entry, slot, cap) || (again ? { code: 'taken-twice', why: again } : null)
      return found ? [{ code: `${found.code}:${ref.id}`, ok: false, text: ref.name, why: found.why }] : []
    })
  },
  /** `options`: every spell the step could take: { id, name, entry, rank, curriculum, known, status, why }. `rank` is the
   * spell's own; `cap` is also the rank a repertoire learns it at. */
  choice({ build, slot }) {
    if (slot.pick) return pickChoice(build, slot)
    const want = wantedAt(slot.caster, slot.level)
    const known = elsewhere(build, slot)
    const { tradition } = slot.caster
    const options = build.book.list('spell')
      .filter((e) => !isFocus(e) && (!tradition || traditionsOf(e).includes(tradition) || open(slot.caster, e.id)) && (spellRank(e) > 0 ? want.spells + want.curriculum : want.cantrips))
      .map((entry) => {
        const found = against(entry, slot, want.cap)
        return { id: entry.id, name: entry.name, entry, rank: spellRank(entry), curriculum: onCurriculum(slot.caster, entry.id), known: known.get(knownKey(slot, entry, null, heightenTo(want))) ?? null, status: found ? found.code : 'ok', why: found?.why || '' }
      })
    return { ...want, type: slot.caster.type, count: want.cantrips + want.spells + want.curriculum, options, ...(slot.caster.taughtNote && { taughtNote: slot.caster.taughtNote }) }
  },
}
