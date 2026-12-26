// The runesmith's runes (Impossible Magic, "Runes"; not the runes etched on gear). Foundry ships none, so each row of the
// hand-written "table:runesmith-runes" becomes an entry of the "runesmithRune" category. "table:runic-repertoire" says who
// learns how many of them, and how many can be etched at once. Its rows:
//   { from, learns: { level: n }, etched }       a class: that many more at each of those levels, none above the level
//   { from, count, maxLevel?, etched? }          a feat: that many when it is taken
//   { from, count, known: true }                 a feat that picks among the runes already known (Runic Tattoo): not more of them
// `etched` is { level: n }, the most sustained from that character level on; of two the class's (first in the table) counts.
import { omit } from './omit.js'

export const RUNE = 'runesmithRune'

export function runeEntries(table) {
  return (table?.rows || []).map((row) => ({
    id: row.id, category: RUNE, name: row.name, license: table.license, remaster: table.remaster, title: table.title,
    foundry: { type: 'rune' }, description: row.description,
    system: { ...omit(row, 'id', 'name', 'level', 'traits', 'description'), level: { value: row.level }, traits: { value: row.traits, rarity: 'common' }, rules: [] },
  }))
}

export const isDiacritic = (entry) => !!entry.system.traits.value.includes('diacritic')
export const runeSlots = (build) => build.slots.filter((s) => s.kind === 'runes')

/**
 * The runic repertoire at a level: { etched, runes: [{ id, name, level, from, tattoo }] }, or null for a character without one.
 * `from` is the level a step learned the rune at, or the feat that did. A forged rune (Forge New Word) goes by its spell.
 */
export function repertoireAt(build, level) {
  const have = build.inPlay(level)
  const rows = build.book.repertoire.filter((r) => have.some((e) => e.entry.id === r.from))
  if (!rows.length) return null
  const etched = rows.find((r) => r.etched)?.etched
  const known = new Map()
  let tattoo = []
  for (const slot of runeSlots(build)) {
    if (slot.level > level) continue
    const value = build.character.slots[slot.id]?.value || []
    if (slot.known) { tattoo = value.map((r) => r.id); continue }
    for (const ref of value) {
      const entry = build.book.get(ref.id)
      if (!known.has(ref.id)) known.set(ref.id, { id: ref.id, name: entry?.name || ref.name, level: entry?.system.level.value ?? null, from: slot.from || `learned at level ${slot.level}` })
    }
  }
  const forged = have.find((e) => e.entry.id === 'feat:forge-new-word')?.selected.forgedRune
  const spell = forged && build.book.get(forged)
  if (spell) known.set(forged, { id: forged, name: `Forged rune: ${spell.name}`, level: null, from: 'Forge New Word' })
  return {
    etched: etched ? Object.entries(etched).filter(([at]) => Number(at) <= level).at(-1)?.[1] ?? 0 : 0,
    runes: [...known.values()].map((r) => ({ ...r, tattoo: tattoo.includes(r.id) })).sort((a, b) => (a.level ?? 99) - (b.level ?? 99) || a.name.localeCompare(b.name)),
  }
}
