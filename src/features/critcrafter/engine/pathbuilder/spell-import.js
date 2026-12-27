// #800: the export's spells, read into the character's own sources. The rules decide the slots, the DCs and the gifts; the
// file decides the picks. What only the export shows is guessed and reported; what the editor has no rules for is kept by
// name (research/spellcasting-export-projection, section 5).
//
// A source is found by its name: the class it is named for, `Archetype <class>` for a dedication's, Pathbuilder's own
// pseudo-casters by name. A name that matches no source here is an Unsupported caster, kept as a source of the player's own
// with its type, tradition, ability, slots and lists as sent.
import { castersOf, wantedAt, perDay } from '../casting/casters.js'
import { spellRank, isCantrip, spellRef } from '../casting/spells.js'
import { matching, nameKey } from './names.js'

/** Pathbuilder's own casters that belong to a source the character has, or to another ticket's. */
const PSEUDO = { 'cleric font': 'font', 'animist prepared': 'animist', 'animist apparition': 'animist', eidolon: 'eidolon', 'focus spells': 'focus' }

const list = (v) => (Array.isArray(v) ? v : [])
const text = (v) => String(v ?? '').trim()
/** The export's rank groups as [{ rank, name }]: cantrips are rank 0. */
const rowsOf = (rows) => list(rows).flatMap((g) => list(g?.list).map((name) => ({ rank: Number(g?.spellLevel) || 0, name: text(name) })).filter((r) => r.name))

/**
 * Read every `spellCasters` entry, then check the focus and innate spells the file names against what the choices give.
 * Writes `reading.c`, and the report's `spellDiffers` (slots that differ), `spellGuess` (the level a spell was learned at),
 * `spellKept` (casters and spells kept by name) and `spellLeft` (spells with no legal place).
 */
export function readSpells(reading) {
  const casters = castersOf(reading.view.build, reading.c.level)
  reading.spellDiffers = []
  reading.spellGuess = []
  reading.spellKept = []
  reading.spellLeft = []
  for (const entry of list(reading.build.spellCasters).filter((e) => e && typeof e === 'object')) readCaster(reading, entry, casters)
  readFont(reading)
  readInnate(reading)
}

/** A spell by the name the export gives it, or null when the rules have none by that name. */
function spellOf(reading, name) {
  const [entry] = matching(reading.book, reading.book.list('spell'), name)
  return entry || null
}

/** One `spellCasters` entry, into the source it names. */
function readCaster(reading, entry, casters) {
  const name = text(entry.name)
  if (!name || entry.innate) return // innate spells come from the picks that grant them: see readInnate
  const pseudo = PSEUDO[nameKey(name)]
  if (pseudo) return // the font is evidence for the cleric's own choice; the animist's and the eidolon's are other tickets'
  // Item spells (#676: all under one pseudo-caster) are the gear import's: a staff's or wand's spells come with the item.
  if (/^other spells/i.test(name)) return
  const caster = sourceOf(name, casters)
  if (!caster) return keepCaster(reading, entry, name)
  readLists(reading, caster, entry)
}

/** The source an entry's name means: the class's own, or the dedication's. */
function sourceOf(name, casters) {
  const key = nameKey(name)
  const archetype = name.match(/^Archetype (.+)$/i)?.[1]
  if (archetype) {
    const slug = nameKey(archetype)
    return casters.find((c) => c.kind === 'archetype' && nameKey(c.key.slice('archetype:'.length)) === slug) || null
  }
  return casters.find((c) => c.kind === 'class' && nameKey(c.name) === key)
    || casters.find((c) => c.kind === 'archetype' && nameKey(c.key.slice('archetype:'.length)) === key)
    || null
}

/** The spells of one source: a repertoire or a book into the level steps, what is prepared on the source's record. */
function readLists(reading, caster, entry) {
  const sent = entry.spellcastingType === 'spontaneous' ? 'spontaneous' : 'prepared'
  if (caster.type !== sent) return keepCaster(reading, entry, caster.name)
  const spells = rowsOf(entry.spells)
  const prepared = rowsOf(entry.prepared)
  if (!spells.length && !prepared.length) return
  if (caster.type === 'spontaneous') return readSpontaneous(reading, caster, spells)
  return readPrepared(reading, caster, spells, prepared)
}

/** A spontaneous caster's repertoire: the picks in the level steps, what no level holds beside them. */
function readSpontaneous(reading, caster, rows) {
  const gifts = grantedOf(reading, caster)
  const pool = []
  for (const row of rows) {
    const entry = spellOf(reading, row.name)
    if (!entry) { keepSpell(reading, caster, row); continue }
    const rank = isCantrip(entry) ? 0 : row.rank || spellRank(entry)
    // A spell the rules grant is in the repertoire already: one copy of it is not a pick.
    const gift = `${rank}|${entry.id}`
    if (gifts.has(gift)) { gifts.delete(gift); continue }
    pool.push({ id: entry.id, name: entry.name, rank, base: spellRank(entry) })
  }
  const spare = fillSteps(reading, caster, pool)
  for (const p of spare) addTo(reading, caster, p.rank ? 'repertoire' : 'cantrips', { id: p.id, name: p.name }, p.rank)
  if (pool.length) guess(reading, caster, 'Level learned')
}

/** A prepared caster: the book into the level steps, and what is prepared on the source's record. */
function readPrepared(reading, caster, spells, prepared) {
  const fromList = !caster.table.book
  // A caster without a spellbook (a cleric) has its prepared spells in `spells`; `prepared` is empty.
  const ranked = []
  const seen = new Set()
  for (const row of fromList ? spells : [...spells, ...prepared]) {
    const entry = spellOf(reading, row.name)
    if (!entry) { keepSpell(reading, caster, row); continue }
    if (seen.has(entry.id)) continue
    seen.add(entry.id)
    ranked.push({ id: entry.id, name: entry.name, rank: spellRank(entry), base: spellRank(entry) })
  }
  if (!fromList) {
    const spare = fillSteps(reading, caster, ranked)
    for (const p of spare) addTo(reading, caster, p.rank ? 'spellbook' : 'cantrips', { id: p.id, name: p.name }, p.rank)
    if (ranked.length) guess(reading, caster, 'Level learned')
    // A spell prepared but not in the book is added to it: real exports are often written with an empty book.
    if (prepared.some((row) => !spells.some((s) => nameKey(s.name) === nameKey(row.name)))) guess(reading, caster, 'Added to the spellbook')
  }
  const highest = Math.max(0, ...(reading.view.casting.find((c) => c.key === caster.key)?.ranks || [0]))
  const byRank = {}
  for (const row of fromList ? spells : prepared) {
    const entry = spellOf(reading, row.name)
    if (!entry) continue
    if (isCantrip(entry)) { addTo(reading, caster, 'cantrips', spellRef(entry), 0); continue }
    const rank = row.rank || spellRank(entry)
    if (rank > highest) { reading.spellLeft.push({ name: entry.name, why: `rank ${rank}, above the highest rank this source has` }); continue }
    ;(byRank[rank] ||= []).push(spellRef(entry))
  }
  for (const [rank, refs] of Object.entries(byRank)) addTo(reading, caster, 'prepared', null, Number(rank), refs)
}

/**
 * The pool into the source's level steps, in level order: cantrips into cantrip slots, spells where the step's rank can hold
 * them. A step learns a spell at its own highest rank, so a pick fits a step only when that rank is no higher than the rank
 * the spell was learned at.
 * @returns {object[]} what no step had room for
 */
function fillSteps(reading, caster, pool) {
  const slots = reading.view.build.slots
    .filter((s) => s.kind === 'spells' && s.source === caster.key && !s.pick)
    .sort((a, b) => a.level - b.level)
  const left = [...pool]
  for (const slot of slots) {
    const want = wantedAt(caster, slot.level)
    const picked = []
    const take = (fits) => {
      const at = left.findIndex(fits)
      if (at < 0) return false
      picked.push(left.splice(at, 1)[0])
      return true
    }
    for (let n = 0; n < want.cantrips; n++) if (!take((p) => !p.rank)) break
    const fitting = (p) => p.rank > 0 && want.cap <= p.rank && p.base <= want.cap
    // The new rank first, then a heightened pick, then one of a lower rank this step can still learn.
    for (let n = 0; n < want.spells + want.curriculum; n++) {
      if (!(take((p) => fitting(p) && p.rank === want.cap) || take((p) => fitting(p) && p.rank > p.base) || take(fitting))) break
    }
    if (picked.length) reading.choose(slot.id, picked.map((p) => (p.rank > p.base ? { id: p.id, rank: p.rank } : p.id)))
  }
  return left
}

/** The spells the rules give a source unasked, as "<rank>|<id>": a bloodline's, a mystery's, a mind's. */
function grantedOf(reading, caster) {
  const gifts = new Set()
  const put = (rank, id) => gifts.add(`${rank || 0}|${id}`)
  for (const [rank, id] of Object.entries(caster.gifts || {})) put(Number(rank), id)
  for (const { rank, id } of caster.onTop || []) put(rank, id)
  for (const ref of caster.psiCantrips || []) put(0, ref.id)
  for (const id of caster.extra || []) put(spellRank(reading.book.get(id) || { system: { level: {} } }), id)
  return gifts
}

/** Add a spell to a source's record: `repertoire`, `prepared` or `spellbook` by rank, `cantrips` as a list. */
function addTo(reading, caster, where, ref, rank = 0, all = null) {
  const added = all || [ref]
  const sources = reading.c.spellcasting.sources
  const had = sources.find((s) => s.key === caster.key) || { key: caster.key, kind: caster.kind, name: caster.name }
  let next
  if (where === 'repertoire') next = { ...had, repertoire: { ...had.repertoire, [rank]: [...(had.repertoire?.[rank] || []), ...added] } }
  else if (where === 'prepared') next = { ...had, prepared: { ...had.prepared, [rank]: [...(had.prepared?.[rank] || []), ...added] } }
  else next = { ...had, [where]: [...(had[where] || []), ...added] }
  const others = sources.filter((s) => s.key !== caster.key)
  reading.c = { ...reading.c, spellcasting: { ...reading.c.spellcasting, sources: [...others, next].sort((a, b) => (a.key < b.key ? -1 : 1)) } }
}

/** A spell the rules have no entry for: kept by name in its source, and listed as Unsupported. */
function keepSpell(reading, caster, row) {
  const ref = { name: row.name, unsupported: { kind: 'spell', level: row.rank } }
  if (caster.type === 'spontaneous') addTo(reading, caster, row.rank ? 'repertoire' : 'cantrips', ref, row.rank)
  else addTo(reading, caster, 'spellbook', ref)
  reading.spellKept.push({ name: row.name, from: caster.name, kind: 'spell', level: row.rank })
}

const knownRef = (reading, row) => {
  const entry = spellOf(reading, row.name)
  return entry ? spellRef(entry) : { name: row.name, unsupported: { kind: 'spell', level: row.rank } }
}
const byRank = (refs) => Object.fromEntries(Object.entries(refs.reduce((out, r) => ((out[r.rank || 0] ||= []).push(r), out), {})).filter(([rank]) => Number(rank)))

/** A caster no source here gives: its type, tradition, ability, slots and lists are kept as sent. */
function keepCaster(reading, entry, name) {
  const type = entry.spellcastingType === 'spontaneous' ? 'spontaneous' : 'prepared'
  const slots = {}
  list(entry.perDay).forEach((n, rank) => { if (rank && Number(n) > 0) slots[rank] = Number(n) })
  const used = new Set(reading.c.spellcasting.sources.map((s) => s.key))
  const n = Array.from({ length: 999 }, (_, i) => i + 1).find((i) => !used.has(`custom:${i}`))
  const cantrips = rowsOf(entry.spells).filter((r) => !r.rank).map((r) => knownRef(reading, r))
  const book = rowsOf(entry.spells).filter((r) => r.rank).map((r) => knownRef(reading, r))
  const prepared = rowsOf(entry.prepared).map((r) => ({ ...knownRef(reading, r), rank: r.rank }))
  const record = {
    key: `custom:${n}`, kind: 'custom', name, type, tradition: entry.magicTradition || 'arcane', ability: entry.ability || 'cha',
    ...(Object.keys(slots).length && { slots }),
    ...(cantrips.length && { cantrips }),
    ...(type === 'spontaneous' ? { repertoire: byRank(book) } : { ...(book.length && { spellbook: book }), ...(prepared.length && { prepared: byRank(prepared) }) }),
    unsupported: { type: entry.spellcastingType || 'prepared', tradition: entry.magicTradition || null, ability: entry.ability || null, rank: Number(entry.proficiency) || 0, cantrips: Number(list(entry.perDay)[0]) || 0 },
  }
  reading.c = { ...reading.c, spellcasting: { ...reading.c.spellcasting, sources: [...reading.c.spellcasting.sources, record].sort((a, b) => (a.key < b.key ? -1 : 1)) } }
  reading.spellKept.push({ name, kind: 'caster' })
}

/** The Cleric Font: the font the cleric has, from the spell it repeats. */
function readFont(reading) {
  const entry = list(reading.build.spellCasters).find((e) => e && nameKey(e.name) === 'cleric font')
  if (!entry) return
  const cleric = castersOf(reading.view.build, reading.c.level).find((c) => c.kind === 'class' && c.table.font)
  if (!cleric?.home) return
  const said = new Set(rowsOf(entry.spells).map((r) => nameKey(r.name)))
  const features = reading.view.build.slots.filter((s) => s.kind === 'choice' && s.id.startsWith(`${cleric.home}#`) && !reading.c.slots[s.id])
  for (const slot of features) {
    const options = slot.options().map((o) => ({ id: o.id ?? o.value, name: o.label }))
    const found = matching(reading.book, options, [...said][0] || '')
    if (found.length) reading.choose(slot.id, found[0].id)
  }
}

/** The innate spells the file names: a check on the picks that grant them, and evidence for a choice left open. */
function readInnate(reading) {
  reading.innateNamed = list(reading.build.spellCasters).filter((e) => e && e.innate)
}

/** A guess: the level a spell of a source was learned at, or that a book was given spells. */
function guess(reading, caster, cc) {
  reading.spellGuess.push({ key: caster.key, title: `${caster.name} spells`, cc })
}
