// A commander's prepared tactics, which Foundry doesn't keep (tables/tactics-<class>.json). A row is { from, folio?, prepared? }:
// what each copy of `from` adds to the folio (`folio`: its own choices give those) and to the number prepared. Tactics are
// prepared at daily preparations, so like other daily picks their slots are there at the character's level only.
import { PHASE } from '../levels.js'
import { refOf } from '../../character.js'

const isTactic = (entry) => !!entry.system.traits?.value?.includes('tactic')

/** How many tactics these entries let a character prepare. */
export const preparedTactics = (book, entries) => entries.reduce((n, e) => n + book.tactics.reduce((t, r) => t + (r.from === e.entry.id ? r.prepared || 0 : 0), 0), 0)

export default function tactics(build) {
  if (build.level !== build.character.level) return
  const count = preparedTactics(build.book, build.entries)
  if (!count) return
  const folio = [...new Set(build.entries.map((e) => e.entry).filter(isTactic))].sort((a, b) => a.name.localeCompare(b.name))
  const ids = Array.from({ length: count }, (_, i) => `daily:tactic-${i + 1}`)
  ids.forEach((id, i) => {
    const chosen = new Set(ids.filter((other) => other !== id).map((other) => refOf(build.character, other)?.id).filter(Boolean))
    build.addSlot({ id, kind: 'pick', category: 'action', phase: PHASE.feats, label: 'Prepared tactic', daily: i + 1, chosen, options: () => folio.map((entry) => ({ entry })) })
  })
}
