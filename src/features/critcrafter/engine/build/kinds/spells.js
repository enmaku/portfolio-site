// The spells one level adds to a source: a list of refs { id, name }.
import { wantedAt, sourceOf } from '../../casting/casters.js'
import { spellRank, traditionsOf, isFocus, spellRef } from '../../casting/spells.js'

const onCurriculum = (caster, id) => Object.values(caster.curriculum || {}).some((ids) => ids.includes(id))

/** How many of the picks are cantrips, other spells, and curriculum spells among those others. */
function counted(build, caster, value) {
  const found = (value || []).map((r) => build.book.get(r.id)).filter(Boolean)
  const ranked = found.filter((e) => spellRank(e) > 0)
  return { cantrips: found.length - ranked.length, ranked: ranked.length, curriculum: ranked.filter((e) => onCurriculum(caster, e.id)).length }
}

/** Where else the character already has a spell of this source: the level of another step, or 'added'. */
function elsewhere(build, slot) {
  const out = new Map()
  for (const [id, stored] of Object.entries(build.character.slots)) {
    if (id !== slot.id && id.startsWith(`spells:${slot.source}:`)) for (const r of stored.value) out.set(r.id, stored.level)
  }
  for (const r of sourceOf(build.character, slot.source)?.spellbook || []) out.set(r.id, 'added')
  return out
}

/** What is against one spell in a step, or null. */
function against(entry, slot, cap) {
  const { tradition, curriculum } = slot.caster
  const rank = spellRank(entry)
  if (isFocus(entry)) return { code: 'focus', why: 'a focus spell, granted by a feature' }
  if (!traditionsOf(entry).includes(tradition) && !Object.values(curriculum || {}).some((ids) => ids.includes(entry.id))) return { code: 'tradition', why: `not on the ${tradition} list` }
  if (rank > cap) return { code: 'rank', why: `rank ${rank}, above rank ${cap}` }
  return null
}

export default {
  store(value, { build, slot }) {
    const ids = [...new Set((value || []).map((v) => (typeof v === 'string' ? v : v.id)))]
    const refs = ids.map((id) => {
      const entry = build.book.get(id)
      if (entry) return spellRef(entry)
      const kept = value.find((v) => v.id === id)
      if (!kept) throw new Error(`${slot.id}: no spell ${id} in the rules`)
      return { id, name: kept.name }
    })
    return refs.length ? refs : undefined
  },
  text: ({ value }) => (value || []).map((r) => r.name).join(', '),
  filled({ build, slot, value }) {
    const want = wantedAt(slot.caster, slot.level)
    const got = counted(build, slot.caster, value)
    return got.cantrips >= want.cantrips && got.ranked >= want.spells + want.curriculum && got.curriculum >= want.curriculum
  },
  problems({ build, slot, value }) {
    const { cap } = wantedAt(slot.caster, slot.level)
    const known = elsewhere(build, slot)
    return (value || []).flatMap((ref) => {
      const entry = build.book.get(ref.id)
      if (!entry) return [{ code: 'unresolved', ok: false, text: ref.name, why: 'not in the rules data any more' }]
      const found = against(entry, slot, cap) || (typeof known.get(ref.id) === 'number' && known.get(ref.id) < slot.level ? { code: 'taken-twice', why: `already learned at level ${known.get(ref.id)}` } : null)
      return found ? [{ code: `${found.code}:${ref.id}`, ok: false, text: ref.name, why: found.why }] : []
    })
  },
  /** `options`: every spell the step could take: { id, name, entry, rank, curriculum, known, status, why }. */
  choice({ build, slot }) {
    const want = wantedAt(slot.caster, slot.level)
    const known = elsewhere(build, slot)
    const options = build.book.list('spell')
      .filter((e) => !isFocus(e) && (traditionsOf(e).includes(slot.caster.tradition) || onCurriculum(slot.caster, e.id)) && (want.cantrips || spellRank(e) > 0))
      .map((entry) => {
        const found = against(entry, slot, want.cap)
        return { id: entry.id, name: entry.name, entry, rank: spellRank(entry), curriculum: onCurriculum(slot.caster, entry.id), known: known.get(entry.id) ?? null, status: found ? found.code : 'ok', why: found?.why || '' }
      })
    return { ...want, count: want.cantrips + want.spells + want.curriculum, options }
  },
}
