// Spellcasting written as Pathbuilder keeps it: `spellCasters`, `focus`, `focusPoints` and the casting proficiencies
// (research/spellcasting-export-projection, section 4). Rank groups say what is heightened and repeated; signature spells
// and charges have no place in the file.
import { castersOf } from '../casting/casters.js'
import { focusOf } from '../casting/focus.js'
import { isInnate, innateRank } from '../casting/innate.js'
import { spellRank, isCantrip } from '../casting/spells.js'
import { eidolonSpells } from '../pets/eidolon/evolutions.js'
import { capital } from '../text/labels.js'

const OTHER = 'Other Spells (Staves etc)'
const TRADITIONS = ['arcane', 'divine', 'occult', 'primal']
const rankOf = (rank) => (rank || 0) * 2
const out = (name, note) => ({ kind: 'out', name, note })
const alt = (name, note) => ({ kind: 'alt', name, note })

/** { rank: [names] } as Pathbuilder's groups, in rank order; `also` are ranks written though empty. */
const groups = (byRank, also = []) => [...new Set([...also, ...Object.keys(byRank).map(Number)])].sort((a, b) => a - b)
  .map((spellLevel) => ({ spellLevel, list: byRank[spellLevel] || [] }))
const add = (byRank, rank, ...names) => { if (names.length) (byRank[rank] ??= []).push(...names) }
const perDay = (counts) => Array.from({ length: 11 }, (_, rank) => counts[rank] || 0)

const entry = (name, tradition, type, ability, rank, { slots, spells, prepared = [], innate = false }) => ({
  name, magicTradition: tradition, spellcastingType: type, ability, proficiency: rankOf(rank), focusPoints: 0, innate,
  perDay: perDay(slots), spells, prepared, blendedSpells: [],
})

/** One source of slots, and the Cleric Font beside it when it has one. */
function casterEntries(book, source, caster, name, rank) {
  const slots = { 0: source.custom ? Math.max(source.cantripSlots, source.cantrips.length) : source.cantripSlots }
  for (const r of source.ranks) slots[r] = source.slots[r]
  const ranks = [0, ...source.ranks.filter((r) => source.slots[r] > 0)]
  const listed = {}
  const more = []

  if (source.type === 'spontaneous') {
    // What the rules give is last in its rank.
    const granted = (r) => Number(r.from === 'granted')
    for (const ref of [...source.cantrips, ...Object.values(source.repertoire).flat()].sort((a, b) => granted(a) - granted(b))) add(listed, ref.rank, ref.name)
    return [entry(name, source.tradition, 'spontaneous', source.ability, rank, { slots, spells: groups(listed, ranks) })]
  }

  add(listed, 0, ...source.cantrips.map((r) => r.name))
  const curriculum = new Set(source.curriculum)
  for (const r of source.ranks) {
    const prepared = [...(source.prepared[r] || [])]
    const restricted = source.table.curriculum[r] || 0
    if (restricted && source.font) {
      // The font's slots are Pathbuilder's own caster, one spell a slot; what is left is the cleric's.
      const font = []
      for (let i = prepared.length - 1; i >= 0 && font.length < restricted; i--) if (curriculum.has(prepared[i].id)) font.unshift(...prepared.splice(i, 1))
      const names = font.map((x) => x.name)
      while (names.length < restricted) names.push(book.get(caster.font.ids[0]).name)
      more.push(entry('Cleric Font', source.tradition, 'prepared', source.ability, rank, { slots: { [r]: restricted }, spells: groups({ [r]: names }, [0]) }))
      slots[r] -= restricted
    } else if (restricted && prepared.length >= source.slots[r]) {
      // A curriculum slot is the last of its rank, when the others are filled.
      const at = prepared.findLastIndex((x) => curriculum.has(x.id))
      if (at >= 0) prepared.push(...prepared.splice(at, 1))
    }
    add(listed, r, ...prepared.map((x) => x.name))
  }

  if (source.fromList) return [entry(name, source.tradition, 'prepared', source.ability, rank, { slots, spells: groups(listed, ranks) }), ...more]

  const known = {}
  for (const ref of source.spellbook) add(known, book.get(ref.id) ? spellRank(book.get(ref.id)) : ref.rank ?? 1, ref.name)
  return [entry(name, source.tradition, 'prepared', source.ability, rank, { slots, spells: groups(known), prepared: groups(listed, ranks) }), ...more]
}

/** A name of the player's own that a reader would take for one of Pathbuilder's. */
const clashes = (name, taken) => taken.includes(name) || /^(Archetype |Other Spells)|^(Cleric Font|Focus Spells|Eidolon)$/.test(name)

/** One caster for each entry that gives innate spells, under its own name. */
function innateEntries(view, losses) {
  const { book } = view.build
  const rank = innateRank(view.build.at(view.level))
  const found = new Map()
  for (const r of view.sheet.innate.filter(isInnate)) {
    const key = `${r.entry}|${r.tradition}`
    const at = found.get(key) || { name: book.get(r.entry)?.name || r.from, tradition: r.tradition, byRank: {} }
    found.set(key, at)
    const cantrip = isCantrip(book.get(r.spell))
    const daily = !cantrip && r.per === 'day' && !r.pool
    add(at.byRank, cantrip ? 0 : r.rank, ...Array(daily ? r.uses : 1).fill(r.name))
    if (!cantrip && !daily) {
      const often = r.pool ? 'Uses shared with other spells' : r.uses === null ? 'At will' : `${r.uses} a ${r.per}`
      losses.push(alt(`${r.name} (${at.name})`, `${often}: listed as once a day`))
    }
  }
  return [...found.values()].map((x) => {
    const slots = Object.fromEntries(Object.entries(x.byRank).map(([r, names]) => [r, names.length]))
    return entry(x.name, x.tradition, 'prepared', 'cha', rank, { slots, spells: groups(x.byRank), innate: true })
  })
}

/** Staves, wands, attached spells and the player's charge sources: all Pathbuilder's one caster for them. */
function itemEntries(view, proficiency, losses) {
  for (const g of view.gear) {
    const why = view.itemMagic(g.uid)?.why
    const chosen = view.character.inventory.items.find((it) => it.uid === g.uid)?.spells
    if (why && chosen?.spells?.length) losses.push(out(g.nickname || g.name, `Its spells (${why.toLowerCase()})`))
  }
  const sources = view.itemSources
  const byRank = {}
  for (const s of sources) {
    for (const spell of s.spells) if (!byRank[spell.rank]?.includes(spell.name)) add(byRank, spell.rank, spell.name)
    if (s.kind === 'custom') losses.push(alt(s.name, `Under Other Spells, without its ${s.type}`))
    else for (const item of s.kind === 'wands' ? s.spells.map((w) => w.item) : [s.name]) losses.push(alt(item, 'Its spells are under Other Spells'))
  }
  if (!Object.keys(byRank).length) return []
  const tradition = sources.flatMap((s) => (s.tradition || '').split(', ')).find((t) => TRADITIONS.includes(t)) || 'arcane'
  // Pathbuilder's counts here are the reader's own bonus spells, none to begin with.
  return [entry(OTHER, tradition, 'prepared', 'cha', proficiency[tradition], { slots: {}, spells: groups(byRank, Array.from({ length: 11 }, (_, i) => i)) })]
}

/** The innate spells an eidolon's evolution feats give it. */
function eidolonEntries(view, casters, ranks) {
  const record = view.character.pets.find((p) => p.kind === 'eidolon')
  if (!record || !view.pets.some((p) => p.key === record.key && !p.planned)) return []
  const byRank = {}
  for (const s of eidolonSpells(view.build, view.level, record.eidolon || {})) add(byRank, s.rank, s.name)
  if (!Object.keys(byRank).length) return []
  const summoner = casters.findIndex((c) => c.key === 'class:summoner' || c.key === 'archetype:summoner')
  const tradition = view.build.at(view.level).data.flags.system.eidolon?.tradition || casters[summoner]?.tradition
  const slots = Object.fromEntries(Object.entries(byRank).map(([r, names]) => [r, names.length]))
  return [entry('Eidolon', tradition, 'prepared', 'cha', ranks[summoner] || 1, { slots, spells: groups(byRank) })]
}

function focusBlock(view) {
  const actor = view.build.at(view.level)
  const { spells, sources } = focusOf(actor, view.build.inPlay(view.level))
  const focus = {}
  const traditions = {}
  for (const [as, source] of Object.entries(sources)) {
    const rank = view.sheet.stats[`spell-dc:focus:${as}`]?.rank ?? source.rank
    // Pathbuilder's own place for a spell without a tradition.
    const [tradition, ability] = source.tradition ? [source.tradition, source.attribute] : ['Unassigned', 'General']
    const at = ((focus[tradition] ??= {})[ability] ??= {
      abilityBonus: source.tradition ? actor.attributes[ability].modifier : 0, proficiency: 0, itemBonus: 0, focusCantrips: [], focusSpells: [],
    })
    if (source.tradition) {
      at.proficiency = Math.max(at.proficiency, rankOf(rank))
      traditions[tradition] = Math.max(traditions[tradition] || 0, rank)
    }
    for (const s of spells.filter((x) => x.as === as)) (s.cantrip ? at.focusCantrips : at.focusSpells).push(s.name)
  }
  return { focus, traditions, focusPoints: view.sheet.stats['focus-pool']?.value ?? 0 }
}

/** @returns {{ spellCasters: object[], focus: object, focusPoints: number, casting: object, losses: object[] }} */
export function writeSpells(view) {
  const losses = []
  const { focus, focusPoints, traditions } = focusBlock(view)
  const casters = castersOf(view.build, view.level)
  const ranks = casters.map((c) => view.sheet.stats[`spell-dc:${c.key}`]?.rank || 0)
  const proficiency = Object.fromEntries(TRADITIONS.map((t) => [t, Math.max(traditions[t] || 0, ...casters.map((c, i) => (c.tradition === t ? ranks[i] : 0)))]))
  const taken = casters.filter((c) => c.kind !== 'custom').map((c) => c.name)

  const spellCasters = view.casting.flatMap((source, i) => {
    const caster = casters[i]
    const name = caster.kind === 'archetype' ? `Archetype ${capital(caster.key.split(':')[1])}`
      : caster.kind === 'custom' && clashes(source.name, taken) ? `${source.name} (custom)` : source.name
    if (source.type === 'spontaneous') {
      const marked = Object.entries(source.signature).reduce((n, [r, ids]) => n + ids.filter((id) => source.repertoire[r]?.some((x) => x.id === id)).length, 0)
      if (marked) losses.push(out(`${marked} signature spell${marked === 1 ? '' : 's'}`, name))
    }
    return casterEntries(view.build.book, source, caster, name, ranks[i])
  })
  spellCasters.push(...eidolonEntries(view, casters, ranks), ...innateEntries(view, losses), ...itemEntries(view, proficiency, losses))
  const casting = Object.fromEntries(TRADITIONS.map((t) => [`casting${capital(t)}`, rankOf(proficiency[t])]))
  return { spellCasters, focus, focusPoints, casting, losses }
}
