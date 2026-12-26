// What bars a dedication feat besides its prerequisites (Player Core pg. 215, "Archetypes"): you take two other feats of your
// archetype before another dedication, and a multiclass dedication of your own class is closed to you.
import { predicatesOf } from '../../prerequisites/check.js'
import { optionOf } from '../../rulebook.js'
import { isInside } from '../../homes.js'

const has = (entry, trait) => entry.category === 'feat' && !!entry.system.traits?.value?.includes(trait)
const names = (p, options) => options.has(p) || !!(p?.or || p?.and)?.some((x) => names(x, options))

/** @returns {null | { code: string, text: string, why: string }} */
export function dedicationBar(build, entry, slot) {
  if (!has(entry, 'dedication')) return null
  const cls = build.entries.find((e) => e.entry.category === 'class')?.entry
  if (cls && has(entry, 'multiclass') && entry.id === `feat:${cls.id.split(':')[1]}-dedication`) return { code: 'own-class', text: entry.name, why: 'The dedication of your own class' }
  const had = build.inPlay(slot.level).filter((e) => e.home !== slot.id && !isInside(e.home, slot.id))
  const open = had.find((d) => d.entry !== entry && has(d.entry, 'dedication') && followUps(build.book, d.entry, had) < 2)
  return open ? { code: 'dedication-lock', text: 'Another dedication', why: `Take two other ${open.entry.name} feats first` } : null
}

/** How many archetype feats had are of a dedication: those whose prerequisites name it, or another of them. */
function followUps(book, dedication, had) {
  const named = new Set([optionOf(dedication)])
  const rest = had.filter((e) => e.entry !== dedication && has(e.entry, 'archetype'))
  let n = 0
  for (let found = true; found;) {
    found = false
    for (let i = rest.length - 1; i >= 0; i--) {
      if (!predicatesOf(book, rest[i].entry).some((p) => names(p, named))) continue
      named.add(optionOf(rest[i].entry)); rest.splice(i, 1); n++; found = true
    }
  }
  return n
}
