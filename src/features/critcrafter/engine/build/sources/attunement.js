// The animist's apparitions, attuned at each day's preparations (table:apparitions): two, and one more with Third Apparition
// and with Fourth Apparition, one of them the day's primary. Like other daily picks they are there at the character's level
// only. An apparition the Animist Dedication bonded is not one of these: the dedication's own choice holds it.
import { PHASE } from '../levels.js'
import { refOf } from '../../character.js'

export const PRIMARY = 'daily:apparition-primary'
const ATTUNED = 'daily:apparition-'

export default function attunement(build) {
  const table = build.book.get('table:apparitions')
  if (!table || build.level !== build.character.level) return
  const had = new Set(build.inPlay(build.level).map((e) => e.entry.id))
  const count = Math.max(0, ...table.rows.filter((r) => had.has(r.from)).map((r) => r.attuned))
  if (!count) return
  const holder = build.inPlay(build.level).find((e) => table.rows.some((r) => r.from === e.entry.id))
  const key = table.rows.filter((r) => had.has(r.from)).sort((a, b) => a.attuned - b.attuned).at(-1)?.from
  const options = () => table.apparitions.map((row) => build.book.get(row.from)).filter(Boolean).map((entry) => ({ entry }))
  const ids = Array.from({ length: count }, (_, i) => `${ATTUNED}${i + 1}`)
  for (const [i, id] of ids.entries()) {
    // Each of the day's apparitions is a different one.
    const chosen = new Set(ids.filter((other) => other !== id).map((other) => refOf(build.character, other)?.id).filter(Boolean))
    build.addSlot({ id, kind: 'pick', category: 'classFeature', phase: PHASE.feats, label: count > 1 ? `Apparition ${i + 1}` : 'Apparition', daily: i + 1, chosen, options })
    const entry = build.book.get(refOf(build.character, id)?.id)
    if (entry) build.add(entry, { home: id, parent: holder, phase: PHASE.feats })
  }
  const attuned = ids.map((id) => refOf(build.character, id)).filter(Boolean)
  if (attuned.length > 1) {
    build.addSlot({ id: PRIMARY, kind: 'pick', category: 'classFeature', phase: PHASE.feats, label: 'Primary apparition', daily: 1, options: () => attuned.map((ref) => ({ entry: build.book.get(ref.id) })) })
  }
  // The vessel spell is the primary apparition's (rules/elements/apparition.js).
  build.flags.apparition = { primary: attuned.length > 1 ? refOf(build.character, PRIMARY)?.id ?? null : attuned[0]?.id ?? null, key }
  build.changed(1)
}
