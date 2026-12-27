// The runes one step adds to a runic repertoire (../../runesmith.js): a list of refs { id, name }. A `known` step picks among
// the runes learned by the step's own level (Runic Tattoo): a rune a later step learns is not yet in the repertoire.
import { RUNE, runeSlots } from '../../runesmith.js'

const levelOf = (e) => e.system.level.value

/** The other steps' runes, by id: the level of the step that learned each. */
function learned(build, slot) {
  const out = new Map()
  for (const other of runeSlots(build)) {
    if (other.id === slot.id || other.known) continue
    for (const ref of build.character.slots[other.id]?.value || []) out.set(ref.id, Math.min(other.level, out.get(ref.id) ?? other.level))
  }
  return out
}

/** Whether a rune is in the repertoire by the level the step is taken at: a later step's rune is not yet. */
const byThen = (known, slot, id) => known.has(id) && known.get(id) <= slot.level

/** What is against one rune in a step, or null. */
function against(entry, slot, known) {
  if (slot.known) return byThen(known, slot, entry.id) ? null : { code: 'not-known', why: 'not in your repertoire' }
  const at = known.get(entry.id)
  if (at <= slot.level) return { code: 'taken-twice', why: `already learned at level ${at}` }
  return levelOf(entry) > slot.maxLevel ? { code: 'level', why: `level ${levelOf(entry)}, above level ${slot.maxLevel}` } : null
}

export default {
  store(value, { build, slot }) {
    const ids = [...new Set((value || []).map((v) => (typeof v === 'string' ? v : v.id)))]
    const refs = ids.map((id) => {
      const entry = build.book.get(id)
      if (entry) return { id, name: entry.name }
      const kept = value.find((v) => v.id === id)
      if (!kept) throw new Error(`${slot.id}: no rune ${id} in the rules`)
      return { id, name: kept.name }
    })
    return refs.length ? refs : undefined
  },
  text: ({ value }) => (value || []).map((r) => r.name).join(', '),
  filled: ({ slot, value }) => (value || []).length >= slot.count,
  problems({ build, slot, value }) {
    const known = learned(build, slot)
    const found = (value || []).flatMap((ref) => {
      const entry = build.book.get(ref.id)
      if (!entry) return [{ code: 'unresolved', ok: false, text: ref.name, why: 'not in the rules data any more' }]
      const bad = against(entry, slot, known)
      return bad ? [{ code: `${bad.code}:${ref.id}`, ok: false, text: ref.name, why: bad.why }] : []
    })
    return value.length > slot.count ? [...found, { code: 'too-many', ok: false, text: `${value.length} runes`, why: `this step adds ${slot.count}` }] : found
  },
  /** `options`: every rune the step could take: { id, name, entry, level, learned, status, why }. */
  choice({ build, slot }) {
    const known = learned(build, slot)
    const options = build.book.list(RUNE).filter((e) => !slot.known || byThen(known, slot, e.id)).map((entry) => {
      const bad = against(entry, slot, known)
      return { id: entry.id, name: entry.name, entry, level: levelOf(entry), learned: known.get(entry.id) ?? null, status: bad ? bad.code : 'ok', why: bad?.why || '' }
    })
    return { count: slot.count, maxLevel: slot.maxLevel, known: !!slot.known, options }
  },
}
