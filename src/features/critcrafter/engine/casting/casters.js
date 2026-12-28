// Who casts from spellcasting sources. A caster is found through a hand-authored table (scripts/critcrafter-hand-authored/tables,
// `casting` set) that names the class or feat giving it; to add one (another class, an archetype), write its table.
//   { key, kind: 'class' | 'archetype', home, type: 'prepared' | 'spontaneous', tradition, ability, name, table,
//     school, curriculum,               prepared, with an arcane school
//     more,                             cantrips and slots feats add to the table's: { cantrips, slots: { rank: n } }
//     picks, picked,                    spells chosen out of the spellbook (the table's `picks`): those the character has,
//                                       and { id: [refs] } chosen for each
//     bloodline, gifts, extra,          spontaneous: `gifts` is { rank: spell id } (a bloodline's, or the muse's), `extra` the spell
//     signature }                       ids feats add on top of the table's count, `signature` { extra, maxRank, all? } or null
//     fromList, granted, font           prepared without a spellbook (cleric): any spell of the list, the deity's `granted`
//                                       besides; `font` { name, ids, count, maxRank } its extra slots at the top rank
//     since, rank, rankFrom, also        archetype: the dedication's level, the proficiency its feats give and from which,
//                                       and the bloodline's spells, which are open to it though off the list
// `key` names the source everywhere: choices.spellcasting.sources, stat keys, table state and its plan steps.
import { curriculumOf, spellRank, isCantrip } from './spells.js'
import { bloodlineOf } from './bloodline.js'
import { archetypeCasters } from './archetype.js'
import { deityOf } from '../deities.js'
import { LEVELS } from '../build/levels.js'
import { keyAttributeOf } from '../build/boostGroups.js'

export function castersOf(build, level = build.level) {
  const out = []
  const inPlay = build.inPlay(level)
  const find = (id) => inPlay.find((e) => e.entry.id === id)
  for (const table of build.book.list('table').filter((t) => t.casting && t.casting !== 'archetype')) {
    const given = find(table.class)
    if (!given) continue
    const ability = table.abilityFrom === 'key' ? keyAttributeOf(build) || table.ability : table.ability
    const caster = { key: table.key || table.class, kind: 'class', home: given.home, type: table.casting, tradition: table.tradition ?? null, ability, name: table.label || given.entry.name, table }
    let mind = null
    const school = table.school && inPlay.find((e) => e.entry.system.traits?.otherTags?.includes(table.school.tag))
    if (table.school) Object.assign(caster, { school: school?.entry || null, curriculum: school ? schoolCurriculum(build.book, school, inPlay) : null })
    Object.assign(caster, extrasOf(build, caster, table, find, level))
    if (table.bloodline) {
      // Another bloodline a feat brings (Crossblooded Evolution) gives its blood magic only.
      const own = inPlay.find((e) => e.entry.system.traits?.otherTags?.includes(table.bloodline) && e.parent?.entry.category !== 'feat')
      const { tradition, gifts } = own ? bloodlineOf(build.book, own.entry, own.selected) : { tradition: null, gifts: {} }
      Object.assign(caster, { bloodline: own?.entry || null, tradition: tradition ?? table.tradition ?? null, gifts })
      mind = own || null
    }
    if (table.traditionFrom === 'eidolon') caster.tradition = eidolonTradition(build, level)
    if (table.traditionFrom === 'patron') caster.tradition = patronTradition(build, level)
    if (table.taught) Object.assign(caster, taughtSpells(build, table.taught, inPlay, level), table.taughtNote ? { taughtNote: table.taughtNote } : {})
    if (table.muses) {
      // The muse's spell; a muse taken by another feat or a dedication gives none.
      const spell = Object.entries(table.muses).find(([muse]) => find(muse))?.[1]
      caster.gifts = spell ? { 1: spell } : {}
    }
    if (table.granted) caster.extra = table.granted.filter((row) => find(row.feat)).flatMap((row) => row.spells)
    // A source whose repertoire is the day's attuned apparitions': each gives one spell a rank and a cantrip (table:apparitions).
    if (table.apparitions) Object.assign(caster, apparitionRepertoire(build, table, inPlay, find))
    if (table.signature) {
      const { from, more, all } = table.signature
      const extra = more && find(more.feat) ? more.count : 0
      caster.signature = find(from) ? { extra, maxRank: more?.maxRank ?? 0, ...(all && find(all) && { all: true }) } : null
    }
    if (caster.type === 'prepared' && !table.book) caster.fromList = true
    if (table.deity) Object.assign(caster, deitySpells(build, level))
    if (table.font) caster.font = fontOf(table.font, inPlay, level)
    if (table.extra && find(table.extra.feat)) caster.extra = table.extra
    // Spells known on top of the table's counts (`gifts.extra`, the oracle's): the mystery's, and Divine Access's.
    if (table.gifts?.extra) Object.assign(caster, grantedOnTop(build, find, caster, table))
    if (table.psiCantrips) caster.psiCantrips = psiCantripsOf(build, psiRows(build, table.psiCantrips), level, { mind, own: true })
    // What feats add to the source.
    caster.extras = (table.extras || []).filter((x) => find(x.feat) && (!x.since || level >= x.since)).map((x) => ({ ...x, name: find(x.feat).entry.name }))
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
  const archetypes = archetypeCasters(build, level).map((c) => Object.assign(c, extrasOf(build, c, c.table, find, level)))
  return [...out, ...archetypes, ...customCasters(build)]
}

/**
 * { apparitions: [{ from, name, cantrip, spells }], onTop: [{ rank, id }], signature: { all } }. The apparitions the character
 * is attuned to (or, for the archetype, bonded to) give their spells to its repertoire, up to the rank it casts; the spells a
 * feat adds to the repertoire (`added`) are of the rank they are printed at. All apparition spells are signature spells.
 */
export function apparitionRepertoire(build, table, inPlay, find) {
  const rows = build.book.get(table.apparitions)?.apparitions || []
  const own = new Set(inPlay.map((e) => e.entry.id))
  const apparitions = rows.filter((r) => own.has(r.from)).map((r) => ({ ...r, name: build.book.get(r.from)?.name }))
  const onTop = (table.added || []).filter((r) => find(r.feat)).flatMap((r) => r.spells.map((id) => ({ rank: spellRank(build.book.get(id)) || 0, id })))
  return { apparitions, onTop, signature: { extra: 0, maxRank: 0, all: true } }
}

/** The eidolon's tradition, which is the summoner's and the Summoner archetype's. */
export const eidolonTradition = (build, level) => build.at(level).data.flags.system.eidolon?.tradition || null

/** The patron's tradition, which is the witch's and the Witch archetype's. */
export const patronTradition = (build, level) => build.at(level).data.system.proficiencies.aliases?.witch || null

const psiRows = (build, rule) => (typeof rule === 'string' ? build.book.get(rule)?.psiCantrips : rule) || null

/**
 * The psi cantrips a conscious mind and the feats that add to them give: [{ id, name }]. The class's own mind gives its
 * standard psi cantrips and its unique ones as the character reaches their levels (1, 6 and 10); a dedication's mind gives
 * the one chosen for it, and a feat its own chosen cantrip (`feats`: { feat, flag }, the answer a slug).
 */
export function psiCantripsOf(build, rows, level, { mind = null, own = false } = {}) {
  if (!rows) return []
  const out = []
  const add = (id) => {
    const entry = build.book.get(id)
    if (entry && !out.some((e) => e.id === entry.id)) out.push({ id: entry.id, name: entry.name })
  }
  const fromAnswer = (value) => {
    if (typeof value !== 'string' || !value) return
    add(build.book.get(value) ? value : `spell:${value}`)
  }
  if (mind) {
    const mine = rows.minds?.[mind.entry.id]
    if (mine && own) {
      for (const id of mine.standard || []) add(id)
      for (const [at, id] of Object.entries(mine.unique || {})) if (Number(at) <= level) add(id)
    } else if (rows.mindChoice) fromAnswer(mind.selected?.[rows.mindChoice])
  }
  for (const row of rows.feats || []) for (const e of build.inPlay(level)) if (e.entry.id === row.feat) fromAnswer(e.selected?.[row.flag])
  return out
}

/**
 * Spells a patron, lesson or feat teaches the familiar, on top of those the levels do (table `taught`: `from` an entry, its
 * `spell` or the one its `choice` holds, and the `level` it comes at when later than the entry's own): { taught: [ids], also }
 * — `also` are open though off the list, all but an `onList` row's.
 */
export function taughtSpells(build, rows, inPlay, level = Infinity) {
  const found = rows.filter((row) => (row.level ?? 0) <= level).flatMap((row) => inPlay.filter((e) => e.entry.id === row.from)
    .map((e) => ({ id: row.spell ?? e.selected?.[row.choice], onList: row.onList }))).filter((s) => s.id && build.book.get(s.id))
  return { taught: [...new Set(found.map((s) => s.id))], also: found.filter((s) => !s.onList).map((s) => s.id) }
}

/** "Your deity also adds spells to your spell list": the spells, by the rank the deity gives each at, and open though off it. */
export function deitySpells(build, level) {
  const granted = deityOf(build, level)?.entry.system.deity.spells || []
  return { granted, also: granted.map((s) => s.id) }
}

const FONT_NAMES = { heal: 'Healing', harm: 'Harmful' }

/** The slots of the divine font: which spells they take and how many there are at a level, or null before a font is chosen. */
function fontOf(rule, inPlay, level) {
  const chosen = inPlay.find((e) => e.entry.id === rule.feature)?.selected.divineFont
  if (!chosen) return null
  const both = inPlay.some((e) => e.entry.id === rule.versatile)
  const fonts = both ? Object.keys(rule.spells) : [chosen]
  const count = Object.entries(rule.slots).findLast(([from]) => level >= Number(from))[1]
  return { name: `${fonts.map((f) => FONT_NAMES[f]).join(' or ')} font`, ids: fonts.map((f) => rule.spells[f]), count, maxRank: rule.maxRank }
}

/** A school's curriculum, with what a branch the school gave adds to it (Rooted Wisdom). */
function schoolCurriculum(book, school, inPlay) {
  const lists = [school, ...inPlay.filter((e) => e.parent === school)].map((e) => curriculumOf(book, e.entry)).filter(Boolean)
  if (!lists.length) return null
  const out = {}
  for (const list of lists) for (const [rank, ids] of Object.entries(list)) out[rank] = [...new Set([...(out[rank] || []), ...ids])]
  return out
}

/** What feats add to a source's day, and the spells chosen out of its book. */
function extrasOf(build, caster, table, find, level) {
  const more = { cantrips: 0, slots: {} }
  for (const row of table.more || []) {
    if (!find(row.feat)) continue
    more.cantrips += row.cantrips || 0
    for (const [rank, n] of Object.entries(row.slots || {})) more.slots[rank] = (more.slots[rank] || 0) + n
  }
  const picks = (table.picks || []).filter((pick) => find(pick.feature))
  const picked = {}
  for (const pick of picks) {
    const stored = build.character.slots[pickSlotId(pick, caster.key)]
    picked[pick.id] = stored && stored.level <= level ? stored.value : []
    // A spell mastered brings a slot of its rank.
    if (pick.slots) for (const ref of picked[pick.id]) {
      const entry = build.book.get(ref.id)
      if (entry) more.slots[spellRank(entry)] = (more.slots[spellRank(entry)] || 0) + 1
    }
  }
  return { more, picks, picked }
}

export const pickSlotId = (pick, key) => `${pick.id}:${key}`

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
  const { extra, font } = caster
  // A feat's extra slot may be of a rank the table only opens with it (True Channel Spell's 10th).
  if (extra && extra.rank <= row.slots.length) slots[extra.rank] = (slots[extra.rank] || 0) + extra.slots
  for (const [rank, n] of Object.entries(caster.more?.slots || {})) slots[rank] = (slots[rank] || 0) + n
  const repertoire = byRank(row.repertoire)
  // An apparition gives one spell of each rank it casts, and one cantrip (the table's cantrips are the apparitions').
  for (const a of caster.apparitions || []) for (const rank of Object.keys(a.spells || {})) if (Number(rank) <= row.slots.length) repertoire[rank] = (repertoire[rank] || 0) + 1
  let cantripsOnTop = 0
  for (const { rank } of caster.onTop || []) {
    if (!rank) cantripsOnTop += 1
    else if (slots[rank]) repertoire[rank] = (repertoire[rank] || 0) + 1
  }
  // Slots a feat adds to a rank the table has (Bloodline Perfection).
  const more = Object.fromEntries((caster.extras || []).filter((x) => x.kind === 'slots' && slots[x.rank]).map((x) => [x.rank, { count: x.count, name: x.name }]))
  for (const [rank, { count }] of Object.entries(more)) slots[rank] += count
  const rule = caster.curriculum && caster.table.school
  // The restricted slots on top of the table's: one a rank from a curriculum, the divine font's at the highest rank, or the
  // animist archetype's one a rank for the bonded apparition's spells (Apparition Magic).
  const top = font && Math.min(row.slots.length, font.maxRank)
  const restrained = Object.fromEntries(Object.entries(caster.apparitionSlots ? caster.curriculum || {} : {}).filter(([r]) => Number(r) <= row.slots.length).map(([r, ids]) => [r, ids.length]))
  return {
    cantrips: row.cantrips + cantripsOnTop + (rule ? rule.cantrips : 0) + (caster.more?.cantrips || 0), slots, more, repertoire,
    curriculum: { ...restrained, ...(rule ? Object.fromEntries(Object.keys(slots).filter((r) => Number(r) <= rule.maxRank).map((r) => [r, rule.slots])) : font ? { [top]: font.count } : {}) },
    maxRank: row.slots.length,
  }
}

/** The cantrip picks Pathbuilder's per-day row counts: the table's and the feats' extra ones, not the gifts that come on top. */
export function pickedCantrips(caster, level) {
  const day = perDay(caster, level)
  return day.cantrips - (caster.onTop || []).filter((x) => !x.rank).length
}

/** What a spontaneous caster's level adds by choice: the growth of the repertoire less what is granted. All new spells of a
 * level are of one rank, `cap`. */
function repertoireAt(source, level) {
  // Cantrips that feats add (Cantrip Expansion) aren't a level's: they are added in the Spells tab.
  const caster = { ...source, more: { ...source.more, cantrips: 0 } }
  // Where what is granted comes on top, the table's own counts are the player's choices.
  if (caster.table.gifts?.extra) {
    const [now, before] = [caster.table.rows[level - 1], caster.table.rows[level - 2]]
    const sum = (row) => (row?.repertoire || []).reduce((a, b) => a + b, 0)
    return { cantrips: now.cantrips - (before?.cantrips || 0), spells: sum(now) - sum(before), curriculum: 0, cap: now.slots.length }
  }
  const now = perDay(caster, level)
  const before = level > 1 ? perDay(caster, level - 1) : { cantrips: 0, repertoire: {}, maxRank: 0 }
  const { maxRank, cantrips: gifted = 1 } = caster.table.gifts
  const granted = (rank) => (rank > before.maxRank && rank <= maxRank ? 1 : 0)
  const spells = Object.entries(now.repertoire).reduce((sum, [r, n]) => sum + n - (before.repertoire[r] || 0) - granted(Number(r)), 0)
  return { cantrips: now.cantrips - before.cantrips - (level === 1 ? gifted : 0), spells, curriculum: 0, cap: now.maxRank }
}

/** How many spells a level's step adds: { cantrips, spells, curriculum, cap }. `curriculum` of them are on top of `spells`,
 * from the school's curriculum. `cap` is the highest rank that level has slots for. */
export function wantedAt(caster, level) {
  if (caster.kind === 'archetype') return archetypeAt(caster, level)
  // Every spell of the attuned apparitions is in the repertoire from the start: a level learns none.
  if (caster.apparitions) return { cantrips: 0, spells: 0, curriculum: 0, cap: perDay(caster, level).maxRank }
  if (caster.type === 'spontaneous') return repertoireAt(caster, level)
  // Nothing is learned by level: every spell of the list can be prepared.
  if (caster.fromList) return { cantrips: 0, spells: 0, curriculum: 0, cap: perDay(caster, level).maxRank }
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
    if (caster.fromList) return { cantrips: 0, spells: 0, curriculum: 0, cap: now.maxRank }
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
    const key = `${ref.id ?? ref.name}@${rank}`
    if (!out.has(key)) out.set(key, { id: ref.id, name: ref.name, rank, from, ...(at && { level: at }), ...(ref.unsupported && { unsupported: ref.unsupported }) })
  }
  const cap = perDay(caster, level).maxRank
  for (const a of caster.apparitions || []) {
    if (a.cantrip) put({ id: a.cantrip, name: book.get(a.cantrip)?.name }, 0, 'granted')
    for (const [r, id] of Object.entries(a.spells || {})) if (Number(r) <= cap) put({ id, name: book.get(id)?.name }, Number(r), 'granted')
  }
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
  for (const ref of caster.psiCantrips || []) put(ref, 0, 'granted')
  for (const id of caster.extra || []) {
    const entry = book.get(id)
    if (entry && spellRank(entry) <= cap) put({ id, name: entry.name }, spellRank(entry), 'granted')
  }
  const record = sourceOf(character, caster.key)
  for (const ref of record?.cantrips || []) put(ref, 0, 'added')
  for (const [r, refs] of Object.entries(record?.repertoire || {})) for (const ref of refs) put(ref, Number(r), 'added')
  return [...out.values()]
}
