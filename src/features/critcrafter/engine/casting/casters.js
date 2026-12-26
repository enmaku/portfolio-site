// Who casts from spellcasting sources. A caster is found through a hand-authored table (scripts/critcrafter-hand-authored/tables,
// `casting` set) that names the class or feat giving it; to add one (another class, an archetype), write its table.
//   { key, kind: 'class' | 'archetype', home, type: 'prepared' | 'spontaneous', tradition, ability, name, table,
//     school, curriculum,               prepared, with an arcane school
//     bloodline, gifts, signature }     spontaneous: `gifts` is { rank: spell id }, `signature` { extra, maxRank } or null
//     since, rank, rankFrom, also        archetype: the dedication's level, the proficiency its feats give and from which,
//                                       and the bloodline's spells, which are open to it though off the list
// `key` names the source everywhere: choices.spellcasting.sources, stat keys, table state and its plan steps.
import { curriculumOf, spellRank, isCantrip } from './spells.js'
import { bloodlineOf } from './bloodline.js'
import { archetypeCasters } from './archetype.js'
import { LEVELS } from '../build/levels.js'

export function castersOf(build, level = build.level) {
  const out = []
  const inPlay = build.inPlay(level)
  const find = (id) => inPlay.find((e) => e.entry.id === id)
  for (const table of build.book.list('table').filter((t) => t.casting && t.casting !== 'archetype')) {
    const given = find(table.class)
    if (!given) continue
    const caster = { key: table.class, kind: 'class', home: given.home, type: table.casting, tradition: table.tradition ?? null, ability: table.ability, name: given.entry.name, table }
    const school = table.school && inPlay.find((e) => e.entry.system.traits?.otherTags?.includes(table.school.tag))?.entry
    if (table.school) Object.assign(caster, { school: school || null, curriculum: school ? curriculumOf(build.book, school) : null })
    if (table.bloodline) {
      // Another bloodline a feat brings (Crossblooded Evolution) gives its blood magic only.
      const own = inPlay.find((e) => e.entry.system.traits?.otherTags?.includes(table.bloodline) && e.parent?.entry.category !== 'feat')
      const { tradition, gifts } = own ? bloodlineOf(build.book, own.entry, own.selected) : { tradition: null, gifts: {} }
      Object.assign(caster, { bloodline: own?.entry || null, tradition: tradition ?? table.tradition ?? null, gifts })
    }
    if (table.signature) {
      const { from, more } = table.signature
      const extra = more && find(more.feat) ? more.count : 0
      caster.signature = find(from) ? { extra, maxRank: more?.maxRank ?? 0 } : null
    }
    // Spells known on top of the table's counts (`gifts.extra`, the oracle's): the mystery's, and Divine Access's.
    if (table.gifts?.extra) Object.assign(caster, grantedOnTop(build, find, caster, table))
    // What feats add to the source.
    caster.extras = (table.extras || []).filter((x) => find(x.feat)).map((x) => ({ ...x, name: find(x.feat).entry.name }))
    const second = caster.extras.find((x) => x.kind === 'crossblooded')
    if (second) {
      const other = inPlay.find((e) => e.entry.system.traits?.otherTags?.includes(table.bloodline) && e.parent?.entry.id === second.from)
      second.gifts = other ? bloodlineOf(build.book, other.entry, other.selected).gifts : {}
    }
    // Gifted Power's extra slot takes only what the source was given.
    const given_ = [...Object.values(caster.gifts || {}), ...(caster.onTop || []).map((x) => x.id)]
    caster.extras = caster.extras.map((x) => (x.spells === 'granted' ? { ...x, spells: given_.filter((id) => (spellRank(build.book.get(id) || { system: { level: {} } }) || 0) > 0 && !isCantrip(build.book.get(id))) } : x))
    out.push(caster)
  }
  return [...out, ...archetypeCasters(build, level), ...customCasters(build)]
}

/**
 * { onTop: [{ rank, id }], also: [ids] }. A deity grants three spells; of one that grants more, the player takes three, so
 * they are only opened.
 */
function grantedOnTop(build, find, caster, { access }) {
  const onTop = Object.entries(caster.gifts || {}).map(([rank, id]) => ({ rank: Number(rank), id }))
  const chosen = access && find(access.from)?.selected?.[access.flag]
  const deity = chosen && build.book.get(`deity:${chosen}`)
  const spells = (deity?.system.deity.spells || []).map(({ rank, id }) => ({ rank, id }))
  if (spells.length > (access?.count ?? 0)) return { onTop, also: spells.map((s) => s.id) }
  return { onTop: [...onTop, ...spells] }
}

/** The casters of the player's own: no table but the slots set on them, no steps, and trained at least. */
function customCasters(build) {
  return build.character.spellcasting.sources.filter((s) => s.kind === 'custom' && (s.type === 'prepared' || s.type === 'spontaneous')).map((s) => {
    const ranks = Math.max(0, ...Object.entries(s.slots || {}).filter(([, n]) => n > 0).map(([r]) => Number(r)))
    const slots = Array.from({ length: ranks }, (_, i) => s.slots[i + 1] || 0)
    return {
      key: s.key, kind: 'custom', home: null, type: s.type, tradition: s.tradition, ability: s.ability, name: s.name, rank: 1, rankFrom: s.name,
      table: { name: 'Added by you', title: 'added by you', source: 'not from the rules or an import', rows: LEVELS.map(() => ({ cantrips: 0, slots })) },
      ...(s.type === 'spontaneous' && { signature: { extra: 0, maxRank: 0 } }),
    }
  })
}

/**
 * The table's row at a level, as { cantrips, slots: { rank: n }, curriculum: { rank: n }, repertoire: { rank: n }, maxRank }.
 * `repertoire` and a spontaneous caster's `cantrips` count what is known, the granted spells among them.
 */
export function perDay(caster, level) {
  const row = caster.table.rows[level - 1]
  const byRank = (list = []) => Object.fromEntries(list.map((n, i) => [i + 1, n]).filter(([, n]) => n))
  const slots = byRank(row.slots)
  const repertoire = byRank(row.repertoire)
  let cantripsOnTop = 0
  for (const { rank } of caster.onTop || []) {
    if (!rank) cantripsOnTop += 1
    else if (slots[rank]) repertoire[rank] = (repertoire[rank] || 0) + 1
  }
  // Slots a feat adds to a rank the table has (Bloodline Perfection).
  const more = Object.fromEntries((caster.extras || []).filter((x) => x.kind === 'slots' && slots[x.rank]).map((x) => [x.rank, { count: x.count, name: x.name }]))
  for (const [rank, { count }] of Object.entries(more)) slots[rank] += count
  const rule = caster.curriculum && caster.table.school
  return {
    cantrips: row.cantrips + cantripsOnTop + (rule ? rule.cantrips : 0), slots, more, repertoire,
    curriculum: rule ? Object.fromEntries(Object.keys(slots).filter((r) => Number(r) <= rule.maxRank).map((r) => [r, rule.slots])) : {},
    maxRank: row.slots.length,
  }
}

/** What a spontaneous caster's level adds by choice: the growth of the repertoire less what is granted. All new spells of a
 * level are of one rank, `cap`. */
function repertoireAt(caster, level) {
  // Where what is granted comes on top, the table's own counts are the player's choices.
  if (caster.table.gifts.extra) {
    const [now, before] = [caster.table.rows[level - 1], caster.table.rows[level - 2]]
    const sum = (row) => (row?.repertoire || []).reduce((a, b) => a + b, 0)
    return { cantrips: now.cantrips - (before?.cantrips || 0), spells: sum(now) - sum(before), curriculum: 0, cap: now.slots.length }
  }
  const now = perDay(caster, level)
  const before = level > 1 ? perDay(caster, level - 1) : { cantrips: 0, repertoire: {}, maxRank: 0 }
  const granted = (rank) => (rank > before.maxRank && rank <= caster.table.gifts.maxRank ? 1 : 0)
  const spells = Object.entries(now.repertoire).reduce((sum, [r, n]) => sum + n - (before.repertoire[r] || 0) - granted(Number(r)), 0)
  return { cantrips: now.cantrips - before.cantrips - (level === 1 ? 1 : 0), spells, curriculum: 0, cap: now.maxRank }
}

/** How many spells a level's step adds: { cantrips, spells, curriculum, cap }. `curriculum` of them are on top of `spells`,
 * from the school's curriculum. `cap` is the highest rank that level has slots for. */
export function wantedAt(caster, level) {
  if (caster.kind === 'archetype') return archetypeAt(caster, level)
  if (caster.type === 'spontaneous') return repertoireAt(caster, level)
  const { book, school } = caster.table
  const cap = perDay(caster, level).maxRank
  const first = level === 1
  const newRank = !first && cap > perDay(caster, level - 1).maxRank && cap <= (school?.maxRank ?? 0)
  const curriculum = !school || !caster.curriculum ? 0 : first ? school.start : newRank ? school.perNewRank : 0
  const plain = caster.school && !caster.curriculum ? school.withoutCurriculum.start : 0
  return { cantrips: first ? book.start.cantrips : 0, spells: first ? book.start.spells + plain : book.perLevel, curriculum, cap }
}

/** An archetype's step: the dedication's cantrips, and for each slot rank gained its spells for the book, or one for the
 * repertoire. When a repertoire gains spells of several ranks at once (`mixed`), none is learned heightened. */
function archetypeAt(caster, level) {
  if (level < caster.since) return { cantrips: 0, spells: 0, curriculum: 0, cap: 0 }
  const now = perDay(caster, level)
  const before = level > caster.since ? perDay(caster, level - 1) : { repertoire: {}, slots: {} }
  const first = level === caster.since
  if (caster.type === 'prepared') {
    const gained = Object.keys(now.slots).filter((r) => !before.slots[r]).length
    return { cantrips: first ? caster.table.book.cantrips : 0, spells: gained * caster.table.book.perRank, curriculum: 0, cap: now.maxRank }
  }
  const gained = Object.entries(now.repertoire).flatMap(([r, n]) => Array(Math.max(0, n - (before.repertoire[r] || 0))).fill(Number(r)))
  const mixed = new Set(gained).size > 1
  return { cantrips: first ? caster.table.cantrips : 0, spells: gained.length, curriculum: 0, cap: gained.length ? Math.max(...gained) : now.maxRank, ...(mixed && { mixed }) }
}

export const spellsSlotId = (key, level) => `spells:${key}:${level}`

/** What the character added to a source outside level-up, prepared or starred: its record in choices.spellcasting. */
export const sourceOf = (character, key) => character.spellcasting.sources.find((s) => s.key === key) || null

/** The levels' steps of a source up to a level, in order: [[slot id, stored]]. */
export const stepsOf = (character, key, level) => Object.entries(character.slots)
  .filter(([id, s]) => id.startsWith(`spells:${key}:`) && s.level <= level)
  .sort((a, b) => a[1].level - b[1].level)

/** Every spell a source knows at a level, as refs, each once: the levels' steps and what was added besides. */
export function spellbookOf(character, key, level) {
  const learned = stepsOf(character, key, level).flatMap(([, s]) => s.value)
  return [...new Map([...learned, ...(sourceOf(character, key)?.spellbook || [])].map((r) => [r.id, r])).values()]
}

/** The rank a ref of a repertoire is known at: 0 for a cantrip, else the rank it was learned at. */
export const knownRank = (book, ref, fallback = 1) => {
  const entry = book.get(ref.id)
  const base = entry ? spellRank(entry) : fallback
  return base === 0 ? 0 : ref.rank ?? base
}

/**
 * A spontaneous caster's repertoire at a level, each spell once per rank it is known at: [{ id, name, rank, from, level? }].
 * `from` is 'granted' (the bloodline), 'step' (with the level that learned it) or 'added'.
 */
export function repertoireOf(book, character, caster, level) {
  const out = new Map()
  const put = (ref, rank, from, at) => {
    const key = `${ref.id}@${rank}`
    if (!out.has(key)) out.set(key, { id: ref.id, name: ref.name, rank, from, ...(at && { level: at }) })
  }
  const cap = perDay(caster, level).maxRank
  for (const [r, id] of Object.entries(caster.gifts || {})) {
    const entry = book.get(id)
    if (entry && Number(r) <= cap) put({ id, name: entry.name }, Number(r), 'granted')
  }
  for (const { rank, id } of caster.onTop || []) {
    const entry = book.get(id)
    if (entry && rank <= cap) put({ id, name: entry.name }, rank, 'granted')
  }
  for (const [, step] of stepsOf(character, caster.key, level)) {
    for (const ref of step.value) put(ref, knownRank(book, ref, perDay(caster, step.level).maxRank), 'step', step.level)
  }
  const record = sourceOf(character, caster.key)
  for (const ref of record?.cantrips || []) put(ref, 0, 'added')
  for (const [r, refs] of Object.entries(record?.repertoire || {})) for (const ref of refs) put(ref, Number(r), 'added')
  return [...out.values()]
}
