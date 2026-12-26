// Who casts from spellcasting sources. A caster is found through a hand-authored table (scripts/critcrafter-hand-authored/tables,
// `casting` set) that names the class or feat giving it; to add one (another class, an archetype), write its table.
//   { key, kind: 'class', home, type: 'prepared', tradition, ability, name, table, school, curriculum }
// `key` names the source everywhere: choices.spellcasting.sources, stat keys, table state and its plan steps.
import { curriculumOf } from './spells.js'

export function castersOf(build) {
  const out = []
  for (const table of build.book.list('table').filter((t) => t.casting)) {
    const given = build.entries.find((e) => e.entry.id === table.class)
    if (!given) continue
    const school = table.school && build.entries.find((e) => e.entry.system.traits?.otherTags?.includes(table.school.tag))?.entry
    out.push({
      key: table.class, kind: 'class', home: given.home, type: table.casting, tradition: table.tradition, ability: table.ability, name: given.entry.name,
      table, school: school || null, curriculum: school ? curriculumOf(build.book, school) : null,
    })
  }
  return out
}

/** The table's row at a level, as { cantrips, slots: { rank: n }, curriculum: { rank: n }, maxRank }. */
export function perDay(caster, level) {
  const row = caster.table.rows[level - 1]
  const slots = Object.fromEntries(row.slots.map((n, i) => [i + 1, n]).filter(([, n]) => n))
  const rule = caster.curriculum && caster.table.school
  return {
    cantrips: row.cantrips + (rule ? rule.cantrips : 0), slots,
    curriculum: rule ? Object.fromEntries(Object.keys(slots).filter((r) => Number(r) <= rule.maxRank).map((r) => [r, rule.slots])) : {},
    maxRank: row.slots.length,
  }
}

/** How many spells a level's step adds to the spellbook: { cantrips, spells, curriculum, cap }. `curriculum` of them are on top
 * of `spells`, from the school's curriculum. `cap` is the highest rank that level has slots for. */
export function wantedAt(caster, level) {
  const { book, school } = caster.table
  const cap = perDay(caster, level).maxRank
  const first = level === 1
  const newRank = !first && cap > perDay(caster, level - 1).maxRank && cap <= (school?.maxRank ?? 0)
  const curriculum = !school || !caster.curriculum ? 0 : first ? school.start : newRank ? school.perNewRank : 0
  const plain = caster.school && !caster.curriculum ? school.withoutCurriculum.start : 0
  return { cantrips: first ? book.start.cantrips : 0, spells: first ? book.start.spells + plain : book.perLevel, curriculum, cap }
}

export const spellsSlotId = (key, level) => `spells:${key}:${level}`

/** What the character added to a source outside level-up, or prepared: its record in choices.spellcasting. */
export const sourceOf = (character, key) => character.spellcasting.sources.find((s) => s.key === key) || null

/** Every spell a source knows at a level, as refs, each once: the levels' steps and what was added besides. */
export function spellbookOf(character, key, level) {
  const learned = Object.entries(character.slots)
    .filter(([id, s]) => id.startsWith(`spells:${key}:`) && s.level <= level)
    .sort((a, b) => a[1].level - b[1].level)
    .flatMap(([, s]) => s.value)
  return [...new Map([...learned, ...(sourceOf(character, key)?.spellbook || [])].map((r) => [r.id, r])).values()]
}
