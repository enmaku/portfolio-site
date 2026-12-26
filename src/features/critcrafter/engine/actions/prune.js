// After a change: answers whose slot is gone go with it, except a filled feat slot, which stays flagged (plan.js). While an entry is
// unresolved nothing goes: its slots are missing because the rules data is, not because the user chose otherwise.
import { Build } from '../build/build.js'
import { isAsleep, isExtra, isOrphan } from '../plan.js'
import { withSlot } from '../character.js'

export function prune(character, book) {
  if (book.missingIn(Object.values(character.slots).map((s) => s.value)).length) return character
  for (let round = 0; round < 10; round++) {
    const build = new Build(character, book)
    const homes = new Set(build.entries.map((e) => e.home))
    const gone = Object.entries(character.slots).filter(([id, stored]) => !build.bySlot.has(id) && !isAsleep(build, id) && !homes.has(id) && !isOrphan(build, id, stored) && !isExtra(build, id, stored))
    const wrong = build.entries.filter((e) => character.slots[e.home]?.kind === 'granted' && character.slots[e.home].value.id !== e.entry.id)
    if (!gone.length && !wrong.length) return character
    for (const [id] of gone) character = withSlot(character, id, null)
    for (const e of wrong) character = withSlot(character, e.home, null)
  }
  return character
}
