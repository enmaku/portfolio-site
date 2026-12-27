// Feat slots that an entry gives and Foundry's rules don't (tables/feat-slots-<class>.json). A row is
//   { from, trait, also?, not?, only?, since?, maxLevel: n | 'half' | { below: n }, label?, daily?, eidolon? }: whoever has `from` gets a slot for a class feat
// with `trait` (and `also`, without `not`, one of `only`), of at most `maxLevel` ('half': half the character's level, rounded down;
// `below`: the level less n; `classOnly` only for a character whose own class is that id). A `daily` one is chosen at daily preparations: it is there at the
// character's level only (from level `since`), of a feat that has the `also` trait too, and each of its rows of a class is one
// more slot, in the table's order.
// A row with `levels` gives no feat slot here: it limits the class's own slots of its `category` at those levels (see feats.js),
// or, with the category `skill-increase`, gives one more increase (see skills.js).
import { PHASE } from '../levels.js'
import { featSlot } from './feats.js'

export default function granted(build) {
  const rows = build.book.featSlots
  if (build.level === build.character.level) {
    rows.filter((r) => r.daily).forEach((row, i) => {
      if (build.level < (row.since || 1) || !build.entries.some((e) => e.entry.id === row.from)) return
      slot(build, row, { id: `daily:${row.from.split(':')[1]}`, label: row.label || 'Daily feat', daily: i + 1 })
    })
  }
  const ownClass = build.character.slots?.class?.value?.id
  // The list grows while it is walked: a feat from one of these slots may give a slot of its own.
  for (const e of build.entries) {
    if (e.level !== build.level) continue
    for (const row of rows) if (!row.daily && !row.levels && row.from === e.entry.id && (!row.eidolon || build.entries.some((x) => x.entry.id === row.eidolon)) && (!row.classOnly || row.classOnly === ownClass)) slot(build, row, { id: `granted:${e.home}:feat`, label: row.label, grantedBy: e.home, inst: e })
  }
}

function slot(build, { trait, also, not, only, maxLevel }, spec) {
  const max = maxLevel === 'half' ? Math.floor(build.level / 2) : maxLevel?.below ? build.level - maxLevel.below : maxLevel
  featSlot(build, { category: 'class', trait, also, not, only, maxLevel: max, phase: PHASE.feats, ...spec })
}
