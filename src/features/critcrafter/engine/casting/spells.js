// What the rules say of a spell entry, and of an arcane school's curriculum.

export const isCantrip = (entry) => !!entry.system.traits?.value?.includes('cantrip')
/** 0 for a cantrip, else the spell's base rank. */
export const spellRank = (entry) => (isCantrip(entry) ? 0 : entry.system.level?.value ?? 1)
export const traditionsOf = (entry) => entry.system.traits?.traditions || []
export const isFocus = (entry) => !!entry.system.traits?.value?.includes('focus')
export const spellRef = (entry) => ({ id: entry.id, name: entry.name })

const curricula = new WeakMap()
/** The curriculum of an arcane school as { rank: [spell ids] }, 0 for cantrips; null when it has none. The packs give it as
 * links under "Curriculum" in the school's text, one line a rank. */
export function curriculumOf(book, school) {
  if (!curricula.has(school)) {
    const text = school.description || ''
    // A school's branch (Rooted Wisdom) calls its list "Additional Curriculum"; "No Curriculum" is no list.
    const start = text.search(/>(Additional )?Curriculum</)
    const end = text.indexOf('School Spell', start)
    const byName = new Map(book.list('spell').map((s) => [s.name, s.id]))
    const out = {}
    if (start >= 0) {
      for (const line of text.slice(start, end < 0 ? undefined : end).split('<strong>').slice(1)) {
        const rank = /^cantrips/i.test(line) ? 0 : Number(line.match(/^(\d+)(st|nd|rd|th)/)?.[1] ?? NaN)
        if (Number.isNaN(rank)) continue
        const ids = [...line.matchAll(/data-ref="Compendium\.pf2e\.spells-srd\.Item\.([^"]+)"/g)].map((m) => byName.get(m[1])).filter(Boolean)
        if (ids.length) out[rank] = ids
      }
    }
    curricula.set(school, Object.keys(out).length ? out : null)
  }
  return curricula.get(school)
}
