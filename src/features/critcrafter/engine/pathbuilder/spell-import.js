// #800: the export's spells, read into the character's own sources. The rules decide the slots, the DCs and the gifts; the
// file decides the picks. What only the export shows is guessed and reported; what the editor has no rules for is kept by
// name (research/spellcasting-export-projection, section 5).
//
// A source is found by its name: the class it is named for, `Archetype <class>` for a dedication's, Pathbuilder's own
// pseudo-casters by name. A name that matches no source here is an Unsupported caster, kept as a source of the player's own
// with its type, tradition, ability, slots and lists as sent.
import { castersOf, wantedAt, perDay, pickedCantrips } from '../casting/casters.js'
import { spellRank, isCantrip, spellRef } from '../casting/spells.js'
import { eidolonSpellSlots } from '../pets/eidolon/evolutions.js'
import { KINDS } from '../pets/index.js'
import { matching, nameKey } from './names.js'

/** Pathbuilder's own casters that belong to a source the character already has: the Cleric Font is the cleric's choice. */
const PSEUDO = { 'cleric font': 'font' }
/** Pathbuilder's names for the animist's two sources, which are not named for the class. */
const NAMED = { 'animist prepared': 'class:animist', 'animist apparition': 'class:animist-apparition' }
/** Pathbuilder's pseudo-caster for focus spells that no tradition block holds. */
const FOCUS_CASTER = 'focus spells'

const list = (v) => (Array.isArray(v) ? v : [])
const text = (v) => String(v ?? '').trim()
/** The export's rank groups as [{ rank, name }]: cantrips are rank 0. */
const rowsOf = (rows) => list(rows).flatMap((g) => list(g?.list).map((name) => ({ rank: Number(g?.spellLevel) || 0, name: text(name) })).filter((r) => r.name))

/**
 * Read every `spellCasters` entry, then check the focus and innate spells the file names against what the choices give.
 * Writes `reading.c`, and the report's `spellDiffers` (slots that differ), `spellGuess` (the level a spell was learned at),
 * `spellKept` (casters and spells kept by name), `spellLeft` (spells with no legal place) and `spellFolded` (Pathbuilder's
 * pseudo-casters read into the character's own sources).
 */
export function readSpells(reading) {
  const casters = castersOf(reading.view.build, reading.c.level)
  reading.spellDiffers = []
  reading.spellGuess = []
  reading.spellKept = []
  reading.spellLeft = []
  reading.spellFolded = []
  const paired = []
  for (const entry of list(reading.build.spellCasters).filter((e) => e && typeof e === 'object')) {
    const caster = readCaster(reading, entry, casters)
    if (caster) paired.push([caster, entry])
  }
  readFont(reading)
  readInnate(reading)
  readFocus(reading)
  // Rituals have no place in the character model: kept as sent, so the export repeats them.
  const rituals = list(reading.build.rituals).map((r) => text(typeof r === 'string' ? r : r && r.name)).filter(Boolean)
  if (rituals.length) keepSpellcasting(reading, { rituals })
  // The slot counts are compared last: a choice the focus spells gave (a school, a mystery) changes what the rules give.
  for (const [caster, entry] of paired) compareSlots(reading, caster, entry)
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
  if (pseudo) return // the font is evidence for the cleric's own choice
  // The eidolon's innate spells go on its card, after the pets are read; the focus spells are read with `focus`.
  if (nameKey(name) === 'eidolon' || nameKey(name) === FOCUS_CASTER) return
  // Item spells: Pathbuilder writes them all under one pseudo-caster, so they become one source of the player's own.
  if (/^other spells/i.test(name)) return readItems(reading, entry)
  const caster = NAMED[nameKey(name)] ? casters.find((c) => c.key === NAMED[nameKey(name)]) : sourceOf(name, casters)
  if (!caster) return keepCaster(reading, entry, name)
  readLists(reading, caster, entry)
  return caster
}

/**
 * The slots Pathbuilder has against the rules': one row for a source whose slots differ. Its switch adds the slot modifiers
 * that match Pathbuilder (a Bonus Spells setting the file can't tell from a change of the player's).
 */
function compareSlots(reading, caster, entry) {
  // A choice the file gave as evidence may have changed what the rules give: read the source again.
  const now = castersOf(reading.view.build, reading.c.level).find((c) => c.key === caster.key) || caster
  const day = perDay(now, reading.c.level)
  const sent = list(entry.perDay).map((n) => Number(n) || 0)
  // Pathbuilder keeps a cleric's divine font slots in a caster of its own; the rules count them in the cleric's own source.
  if (caster.kind === 'class' && nameKey(caster.name) === 'cleric') {
    // (At 19th level Pathbuilder puts them at its 10th-rank index; Divine Font slots can't be 10th rank, so 9th at most.)
    const font = list(reading.build.spellCasters).find((e) => e && typeof e === 'object' && nameKey(text(e.name)) === 'cleric font')
    for (const [i, n] of list(font?.perDay).entries()) if (i) sent[Math.min(i, 9)] = (sent[Math.min(i, 9)] || 0) + (Number(n) || 0)
  }
  const ranks = new Set([...Object.keys(day.slots), ...Object.keys(day.curriculum), ...sent.map((n, i) => (i && n ? i : 0))].map(Number).filter(Boolean))
  const slots = {}
  const mods = []
  for (const rank of [...ranks].sort((a, b) => a - b)) {
    const rules = (day.slots[rank] || 0) + (day.curriculum[rank] || 0)
    const pb = sent[rank] || 0
    if (pb === rules) continue
    slots[rank] = { rules, pb }
    mods.push({ stat: `spell-slots:${caster.key}:${rank}`, amount: pb - rules })
  }
  // Pathbuilder's cantrips are the ones picked: a bloodline's or a mystery's gift is not among its slots.
  const picked = pickedCantrips(now, reading.c.level)
  const cantrips = picked === (sent[0] || 0) ? null : { rules: picked, pb: sent[0] || 0 }
  if (!mods.length && !cantrips) return
  reading.spellDiffers.push({ key: caster.key, title: `${caster.name} spell slots`, slots, mods, ...(cantrips && { cantrips }) })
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
  // A source whose repertoire is its attuned apparitions' (the animist's): the file's spells are a check on the choices.
  if (caster.apparitions) return readApparitions(reading, caster, rows)
  const gifts = grantedOf(reading, caster)
  const pool = []
  for (const row of rows) {
    const entry = spellOf(reading, row.name)
    if (!entry) { keepSpell(reading, caster, row); continue }
    const base = spellRank(entry)
    // A cantrip in a ranked group, or a spell below its own rank: illegal, so left for the player to enter again.
    if (isCantrip(entry) && row.rank) { reading.spellLeft.push({ name: entry.name, why: 'a cantrip in a rank group' }); continue }
    if (row.rank && row.rank < base) { reading.spellLeft.push({ name: entry.name, why: `rank ${row.rank}, below its own rank ${base}` }); continue }
    const rank = isCantrip(entry) ? 0 : row.rank || base
    // A spell the rules grant is in the repertoire already: one copy of it is not a pick.
    const gift = `${rank}|${entry.id}`
    if (gifts.has(gift)) { gifts.delete(gift); continue }
    // The same spell twice at one rank is kept once: a repertoire can't hold it twice.
    if (pool.some((p) => p.id === entry.id && p.rank === rank)) { guess(reading, caster, 'The same spell twice at one rank'); continue }
    pool.push({ id: entry.id, name: entry.name, rank, base })
  }
  const spare = fillSteps(reading, caster, pool)
  for (const p of spare) addTo(reading, caster, p.rank ? 'repertoire' : 'cantrips', { id: p.id, name: p.name }, p.rank)
  if (pool.length) guess(reading, caster, 'Level learned')
}

/**
 * The animist's apparition source: each apparition gives one spell a rank and a cantrip, so the file's spells are evidence
 * for which apparitions are attuned, never picks of their own. A spell no apparition gives is kept by name.
 */
function readApparitions(reading, caster, rows) {
  const apparitions = reading.book.get(caster.table.apparitions)?.apparitions || []
  const known = () => new Set(repertoireNames(reading, caster.key))
  for (const row of rows) {
    if (known().has(row.name)) continue
    const entry = spellOf(reading, row.name)
    if (!entry) { reading.spellKept.push({ key: caster.key, name: row.name, from: caster.name, kind: 'spell', level: row.rank }); continue }
    const owners = apparitions.filter((r) => r.cantrip === entry.id || Object.values(r.spells || {}).includes(entry.id)).map((r) => r.from)
    const offer = owners.map((key) => offerOf(reading, key, () => true)).find(Boolean)
    if (offer) { reading.choose(offer.slot.id, offer.id); reading.apparitionsGuessed = true; guess(reading, caster, 'Attuned apparitions') }
    if (!known().has(entry.name)) reading.spellKept.push({ key: caster.key, name: entry.name, from: caster.name, kind: 'spell', level: row.rank })
  }
}

/** What the character's view already gives a source as known spells and cantrips, by name. */
function repertoireNames(reading, key) {
  const c = reading.view.casting.find((x) => x.key === key)
  return c ? [...(c.cantrips || []), ...Object.values(c.repertoire || {}).flat()].map((r) => r.name) : []
}

/** A prepared caster: the book into the level steps, and what is prepared on the source's record. */
function readPrepared(reading, caster, spells, prepared) {
  const fromList = !caster.table.book
  // The book holds every book spell, and any prepared spell the export leaves out of it (real exports often do).
  const known = new Map()
  const kept = new Set()
  const addKnown = (row) => {
    const entry = spellOf(reading, row.name)
    if (!entry) {
      if (!kept.has(nameKey(row.name))) { kept.add(nameKey(row.name)); keepSpell(reading, caster, row) }
      return null
    }
    const spell = { id: entry.id, name: entry.name, rank: spellRank(entry), base: spellRank(entry) }
    if (!known.has(entry.id)) known.set(entry.id, spell)
    return entry
  }
  if (fromList) {
    for (const row of spells) {
      const entry = addKnown(row)
      if (!entry) continue
      if (isCantrip(entry)) addTo(reading, caster, 'cantrips', spellRef(entry), 0)
      else if (row.rank) addPrepared(reading, caster, entry, row.rank)
    }
    return
  }
  for (const row of spells) addKnown(row)
  let added = 0
  for (const row of prepared) if (addKnown(row) && !spells.some((s) => nameKey(s.name) === nameKey(row.name))) added++
  const pool = [...known.values()]
  const spare = fillSteps(reading, caster, pool)
  for (const p of spare) addTo(reading, caster, p.rank ? 'spellbook' : 'cantrips', { id: p.id, name: p.name }, p.rank)
  if (pool.length) guess(reading, caster, 'Level learned')
  // A spell prepared but not in the book is added to it: the spellbook it was prepared from is empty in many real exports.
  if (added) guess(reading, caster, 'Prepared from a spellbook that was empty')
  for (const row of prepared) {
    const entry = addKnown(row)
    if (entry && row.rank) addPrepared(reading, caster, entry, row.rank)
  }
}

/** A prepared spell on the source's record, at the rank it is prepared at. Above the source's highest rank it is left open. */
function addPrepared(reading, caster, entry, rank) {
  const highest = Math.max(0, ...(reading.view.casting.find((c) => c.key === caster.key)?.ranks || [0]))
  if (rank > highest) { reading.spellLeft.push({ name: entry.name, why: `rank ${rank}, above the highest rank this source has` }); return }
  if (rank < spellRank(entry)) { reading.spellLeft.push({ name: entry.name, why: `rank ${rank}, below its own rank ${spellRank(entry)}` }); return }
  addTo(reading, caster, 'prepared', spellRef(entry), rank)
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
    // A step that gains several ranks at once (`mixed`) learns none of them heightened.
    const fitting = (p) => p.rank > 0 && want.cap <= p.rank && p.base <= want.cap && (!want.mixed || p.rank === p.base)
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
  const rank = row.rank || 0
  if (!rank) addTo(reading, caster, 'cantrips', ref, 0)
  else if (caster.type === 'spontaneous') addTo(reading, caster, 'repertoire', ref, rank)
  else if (!caster.table.book) addTo(reading, caster, 'prepared', ref, rank)
  else addTo(reading, caster, 'spellbook', ref)
  reading.spellKept.push({ key: caster.key, name: row.name, from: caster.name, kind: 'spell', level: row.rank })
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
  const cantripRows = [...rowsOf(entry.spells), ...rowsOf(entry.prepared)].filter((r) => !r.rank)
  const cantrips = cantripRows.filter((r, i) => cantripRows.findIndex((x) => nameKey(x.name) === nameKey(r.name)) === i).map((r) => knownRef(reading, r))
  const book = rowsOf(entry.spells).filter((r) => r.rank).map((r) => ({ ...knownRef(reading, r), rank: r.rank }))
  const prepared = rowsOf(entry.prepared).filter((r) => r.rank).map((r) => ({ ...knownRef(reading, r), rank: r.rank }))
  const record = {
    key: `custom:${n}`, kind: 'custom', name, type, tradition: entry.magicTradition || 'arcane', ability: entry.ability || 'cha',
    ...(Object.keys(slots).length && { slots }),
    ...(cantrips.length && { cantrips }),
    ...(type === 'spontaneous' ? { repertoire: byRank(book) } : { ...(book.length && { spellbook: book }), ...(prepared.length && { prepared: byRank(prepared) }) }),
    unsupported: { type: entry.spellcastingType || 'prepared', tradition: entry.magicTradition || null, ability: entry.ability || null, rank: Number(entry.proficiency) || 0, cantrips: Number(list(entry.perDay)[0]) || 0 },
  }
  reading.c = { ...reading.c, spellcasting: { ...reading.c.spellcasting, sources: [...reading.c.spellcasting.sources, record].sort((a, b) => (a.key < b.key ? -1 : 1)) } }
  reading.spellKept.push({ key: record.key, name, kind: 'caster' })
}

/** The Cleric Font: the font the cleric has, from the spell it repeats. The deity still has to allow it. */
function readFont(reading) {
  const entry = list(reading.build.spellCasters).find((e) => e && nameKey(e.name) === 'cleric font')
  if (!entry) return
  const said = rowsOf(entry.spells).map((r) => nameKey(r.name))
  const font = said.includes('heal') ? 'healing' : said.includes('harm') ? 'harmful' : null
  if (!font) return
  for (const slot of reading.view.build.slots.filter((s) => s.kind === 'choice' && !reading.c.slots[s.id])) {
    const options = slot.options().map((o) => ({ id: o.id ?? o.value, name: o.label }))
    // The font's own choice is the one that offers the two fonts.
    if (!options.some((o) => ['healing', 'harmful'].includes(nameKey(o.name)))) continue
    const [found] = matching(reading.book, options, font)
    if (found) reading.choose(slot.id, found.id)
  }
}

/**
 * `Other Spells (Staves etc)`: one item source of the player's own, a staff-like source with its charges, holding the spells
 * the file puts there. Its kind and tradition are guessed: Pathbuilder keeps no such thing as an item source (#676).
 */
function readItems(reading, entry) {
  const spells = rowsOf(entry.spells).filter((r) => r.name)
  if (!spells.length) return
  const tradition = ['arcane', 'divine', 'occult', 'primal'].includes(entry.magicTradition) ? entry.magicTradition : 'arcane'
  const used = new Set(reading.c.spellcasting.sources.map((s) => s.key))
  const n = Array.from({ length: 999 }, (_, i) => i + 1).find((i) => !used.has(`custom:${i}`))
  const record = {
    key: `custom:${n}`, kind: 'custom', name: 'Other Spells', type: 'charges', tradition, ability: entry.ability || 'cha',
    charges: Math.max(1, ...list(entry.perDay).slice(1).map((x) => Number(x) || 0)),
    spells: spells.map((r) => ({ spell: knownRef(reading, r), rank: r.rank })),
  }
  for (const r of spells) if (!spellOf(reading, r.name)) reading.spellKept.push({ key: record.key, name: r.name, from: 'Other Spells', kind: 'spell', level: r.rank })
  reading.c = { ...reading.c, spellcasting: { ...reading.c.spellcasting, sources: [...reading.c.spellcasting.sources, record].sort((a, b) => (a.key < b.key ? -1 : 1)) } }
  reading.spellGuess.push({ key: record.key, title: 'Other Spells', why: ['Its kind and tradition'] })
}

/** A spell the file names that the rules give through a choice: the unfilled choice or pick that offers it. */
function offerOf(reading, id, by) {
  const slots = reading.view.build.slots.filter((s) => !reading.c.slots[s.id] && (s.kind === 'choice' || s.kind === 'pick') && s.options)
  const offers = (slot) => {
    for (const o of slot.options()) {
      const entry = o.entry || reading.book.get(o.id ?? o.value)
      if (entry?.id === id || o.id === id || o.value === id) {
        // A choice keeps the option's own value (a spell's slug); a pick keeps the entry's id.
        return { id: slot.kind === 'choice' ? (o.id ?? o.value) : entry?.id || o.id || o.value, slot }
      }
    }
    return null
  }
  return slots.filter(by).map(offers).find(Boolean) || null
}

/**
 * The innate spells the file names. Each belongs to the feat, heritage or feature that grants it, and the spell is that
 * grant's choice; a spell nothing here grants is kept by name.
 */
function readInnate(reading) {
  const rows = list(reading.build.spellCasters).filter((e) => e && e.innate)
  if (!rows.length) return
  const have = () => new Set(reading.view.sheet.innate.map((r) => r.name))
  const kept = []
  for (const entry of rows) {
    const name = text(entry.name)
    // The grantor's name: the entry's own, or the slot label the export writes instead of the feat's name.
    const names = [name, ...list(reading.build.feats).filter((f) => text(f[4]) === name).map((f) => text(f[0]))].filter(Boolean)
    // A tradition the caster names answers the choice that opens its spell list (Oracular Samsaran's tradition).
    if (entry.magicTradition) {
      for (const slot of reading.view.build.slots.filter((s) => s.kind === 'choice' && !reading.c.slots[s.id] && names.some((n) => nameKey(s.from) === nameKey(n)))) {
        const known = slot.inst?.entry?.system?.rules?.some((r) => r.key === 'InnateSpell')
        if (!known) continue
        const options = slot.options().map((o) => ({ id: o.id ?? o.value, name: o.label }))
        const found = options.find((o) => nameKey(o.name) === nameKey(entry.magicTradition))
        if (found) reading.choose(slot.id, found.id)
      }
    }
    for (const row of rowsOf(entry.spells)) {
      if (have().has(row.name)) continue
      const spell = spellOf(reading, row.name)
      if (!spell) { reading.spellKept.push({ key: null, name: row.name, from: name, kind: 'spell', level: row.rank }); continue }
      const offer = offerOf(reading, spell.id, (slot) => names.some((n) => nameKey(slot.from) === nameKey(n)))
        // A slot label or a variation table names the feat another way: fall back to a grant that itself gives innate spells.
        || offerOf(reading, spell.id, (slot) => (slot.inst?.entry.system.rules || []).some((r) => r.key === 'InnateSpell'))
      if (offer) reading.choose(offer.slot.id, offer.id)
      if (!have().has(spell.name)) reading.spellKept.push({ key: null, name: spell.name, from: name, kind: 'spell', level: row.rank })
    }
    // What no grant here gives is kept as Pathbuilder wrote it, so the export can repeat the row.
    const keptRows = (groups) => list(groups)
      .map((g) => ({ spellLevel: g?.spellLevel, list: list(g?.list).map(text).filter(Boolean).filter((n) => {
        const spell = spellOf(reading, n)
        return !have().has(spell ? spell.name : n)
      }) }))
      .filter((g) => g.list.length)
    const spells = keptRows(list(entry.spells))
    const prepared = keptRows(list(entry.prepared))
    if (spells.length || prepared.length) {
      kept.push({
        name, magicTradition: entry.magicTradition || null, spellcastingType: entry.spellcastingType || 'prepared',
        ability: entry.ability || null, proficiency: Number(entry.proficiency) || 0, focusPoints: Number(entry.focusPoints) || 0,
        innate: true, perDay: list(entry.perDay).map((n) => Number(n) || 0), spells, prepared, blendedSpells: list(entry.blendedSpells),
      })
    }
  }
  if (kept.length) keepSpellcasting(reading, { innate: kept })
}

/** Pathbuilder content the character model doesn't hold: the export repeats it so an import and export lose nothing. */
function keepSpellcasting(reading, more) {
  const kept = { ...(reading.c.spellcasting.kept || {}), ...more }
  reading.c = { ...reading.c, spellcasting: { ...reading.c.spellcasting, kept } }
}

/** The focus spells the file names: a check on the choices, and evidence for one left open (a school, a mystery, a domain). */
function readFocus(reading) {
  const named = []
  for (const [tradition, byAbility] of Object.entries(reading.build.focus || {})) {
    for (const [ability, block] of Object.entries(byAbility || {})) {
      for (const name of list(block?.focusCantrips)) named.push({ name: text(name), tradition, ability, block, cantrip: true })
      for (const name of list(block?.focusSpells)) named.push({ name: text(name), tradition, ability, block, cantrip: false })
    }
  }
  const listed = readFocusCaster(reading, named)
  if (!named.length) return
  const tables = reading.book.list('table').filter((t) => t.focusLines)
  const rows = tables.flatMap((t) => t.focusLines)
  for (const row of named.filter((r) => r.name)) {
    if (reading.view.sheet.focus.spells.some((s) => s.name === row.name)) continue
    const spell = spellOf(reading, row.name)
    if (!spell) { reading.spellKept.push({ key: null, name: row.name, from: 'Focus', kind: 'spell' }); continue }
    // A psychic's psi cantrips are listed with the focus spells; its conscious mind grants them, and no focus spell grants them.
    if (castersOf(reading.view.build, reading.c.level).some((c) => (c.psiCantrips || []).some((p) => p.id === spell.id))) continue
    const keys = rows.filter((r) => [r.initial, r.advanced, r.greater, r.spell, r.step].includes(spell.id)).map((r) => r.key).filter(Boolean)
    const offer = keys.map((key) => offerOf(reading, key, () => true)).find(Boolean)
    if (offer) reading.choose(offer.slot.id, offer.id)
    if (!reading.view.sheet.focus.spells.some((s) => s.name === spell.name)) reading.spellKept.push({ key: null, name: spell.name, from: 'Focus', kind: 'spell' })
  }
  keepFocus(reading, named)
  // Only what a choice grants has moved: the rest is already listed as Unsupported.
  const left = new Set(reading.spellKept.filter((k) => k.from === 'Focus').map((k) => nameKey(k.name)))
  const placed = listed.filter((name) => !left.has(nameKey(spellOf(reading, name)?.name || name)))
  if (placed.length) reading.spellFolded.push({ name: 'Focus Spells', into: 'the focus spells', spells: placed })
}

/** The `Focus Spells` caster's spells, added to those `focus` names: they have no tradition of their own. */
function readFocusCaster(reading, named) {
  const rows = list(reading.build.spellCasters)
    .filter((e) => e && nameKey(e.name) === FOCUS_CASTER)
    .flatMap((e) => [...rowsOf(e.spells), ...rowsOf(e.prepared)])
  for (const row of rows) {
    if (named.some((n) => nameKey(n.name) === nameKey(row.name))) continue
    const spell = spellOf(reading, row.name)
    named.push({ name: row.name, tradition: null, ability: null, block: null, cantrip: Boolean(spell && isCantrip(spell)) })
  }
  return [...new Set(rows.map((r) => r.name))]
}

/**
 * The `Eidolon` caster: the innate spells of the summoner's evolution feats, each into a choice of that rank on the eidolon's
 * card. One no feat has room for is left out and listed. Runs once the pets are read.
 */
export function readEidolonSpells(reading) {
  const rows = list(reading.build.spellCasters)
    .filter((e) => e && nameKey(e.name) === 'eidolon')
    .flatMap((e) => rowsOf(e.spells))
  if (!rows.length) return
  const { build } = reading.view
  const [grant] = KINDS.find((k) => k.kind === 'eidolon').grants(build)
  const free = grant ? eidolonSpellSlots(build, reading.c.level) : []
  const tradition = build.at(reading.c.level).data.flags.system.eidolon?.tradition
  const spells = {}
  const placed = []
  for (const row of rows) {
    const spell = spellOf(reading, row.name)
    const leave = (why) => reading.left.push({ name: spell?.name || row.name, why })
    if (!spell) { leave('not a spell the rules have'); continue }
    const rank = isCantrip(spell) ? 0 : spellRank(spell)
    if (rank !== row.rank) { leave(`written at rank ${row.rank}; an eidolon's innate spell is of its own rank, ${rank}`); continue }
    if (tradition && !spell.system.traits?.traditions?.includes(tradition)) { leave(`not on the ${tradition} spell list of the eidolon`); continue }
    const at = free.findIndex(([, r]) => r === rank)
    if (at < 0) { leave(`no evolution feat leaves room for the eidolon to have it`); continue }
    const [[key]] = free.splice(at, 1)
    spells[key] = { id: spell.id, name: spell.name }
    placed.push(spell.name)
  }
  if (!placed.length) return
  const had = reading.c.pets.find((p) => p.kind === 'eidolon') || { key: 'eidolon', kind: 'eidolon', grantedBy: grant.home, imported: true }
  const record = { ...had, eidolon: { ...had.eidolon, spells } }
  reading.c = { ...reading.c, pets: [...reading.c.pets.filter((p) => p.kind !== 'eidolon'), record] }
  reading.spellFolded.push({ name: 'Eidolon', into: 'the eidolon’s innate spells', spells: placed })
}

/** Focus spells and blocks the rules don't grant are kept as Pathbuilder wrote them, and a source's own tradition when it has none. */
function keepFocus(reading, named) {
  const { spells, sources } = reading.view.sheet.focus
  const blocks = new Map()
  const overrides = {}
  for (const row of named) {
    if (!row.name) continue
    const spell = spellOf(reading, row.name)
    // A psychic's psi cantrips are listed with the focus spells; its conscious mind grants them as cantrips.
    if (spell && castersOf(reading.view.build, reading.c.level).some((c) => (c.psiCantrips || []).some((p) => p.id === spell.id))) continue
    const hit = spells.find((s) => nameKey(s.name) === nameKey(row.name) || (spell && nameKey(s.name) === nameKey(spell.name)))
    if (hit) {
      const source = sources[hit.as]
      if (source && !source.tradition && row.tradition) overrides[hit.as] = { tradition: row.tradition, ability: row.ability }
      else if (row.tradition && source && source.tradition && source.attribute && (source.tradition !== row.tradition || source.attribute !== row.ability)) overrides[hit.as] = { tradition: row.tradition, ability: row.ability }
      continue
    }
    const key = `${row.tradition}|${row.ability}`
    const block = blocks.get(key) || {
      // Pathbuilder's own place for a spell without a tradition.
      tradition: row.tradition || 'Unassigned', ability: row.ability || 'General',
      abilityBonus: Number(row.block?.abilityBonus) || 0, proficiency: Number(row.block?.proficiency) || 0, itemBonus: Number(row.block?.itemBonus) || 0,
      focusCantrips: [], focusSpells: [],
    }
    const into = row.cantrip ? block.focusCantrips : block.focusSpells
    if (!into.includes(row.name)) into.push(row.name)
    blocks.set(key, block)
  }
  if (blocks.size || Object.keys(overrides).length) {
    keepSpellcasting(reading, { ...(blocks.size && { focus: [...blocks.values()] }), ...(Object.keys(overrides).length && { focusSources: overrides }) })
  }
}

/** A guess: the level a spell of a source was learned at, or that a book was given spells. */
function guess(reading, caster, cc) {
  const had = reading.spellGuess.find((g) => g.key === caster.key)
  if (had) { if (!had.why.includes(cc)) had.why.push(cc); return }
  const title = /spells?$/i.test(caster.name) ? caster.name : `${caster.name} spells`
  reading.spellGuess.push({ key: caster.key, title, why: [cc] })
}
