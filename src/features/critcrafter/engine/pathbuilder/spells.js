// Spellcasting written as Pathbuilder keeps it: `spellCasters`, `focus`, `focusPoints` and the casting proficiencies
// (research/spellcasting-export-projection, section 4). Rank groups say what is heightened and repeated; signature spells
// and charges have no place in the file.
import { castersOf, pickedCantrips } from '../casting/casters.js'
import { focusOf } from '../casting/focus.js'
import { isInnate, innateRank } from '../casting/innate.js'
import { spellRank, isCantrip } from '../casting/spells.js'
import { eidolonSpells } from '../pets/eidolon/evolutions.js'
import { capital } from '../text/labels.js'
import { nameKey } from './names.js'

const nameKeyOf = (name) => nameKey(String(name ?? ''))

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
function casterEntries(book, source, caster, name, rank, level) {
  // Pathbuilder's per-day row counts the cantrips the player picks, not the gifts that come on top (a mystery's, a bloodline's).
  const slots = { 0: source.custom ? Math.max(source.cantripSlots, source.cantrips.length) : pickedCantrips(caster, level) }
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
  const out = [...found.values()].map((x) => {
    const slots = Object.fromEntries(Object.entries(x.byRank).map(([r, names]) => [r, names.length]))
    return entry(x.name, x.tradition, 'prepared', 'cha', rank, { slots, spells: groups(x.byRank), innate: true })
  })
  // Innate rows the rules don't grant, as the import kept them: Pathbuilder's own row is written again.
  for (const row of view.character.spellcasting?.kept?.innate || []) {
    const hit = out.find((c) => nameKeyOf(c.name) === nameKeyOf(row.name) && c.magicTradition === row.magicTradition)
    if (!hit) {
      out.push({
        name: row.name, magicTradition: row.magicTradition, spellcastingType: row.spellcastingType || 'prepared', ability: row.ability || 'cha',
        proficiency: Number(row.proficiency) || 0, focusPoints: Number(row.focusPoints) || 0, innate: true,
        perDay: [...(row.perDay || [])], spells: (row.spells || []).map((g) => ({ spellLevel: g.spellLevel, list: [...g.list] })),
        prepared: (row.prepared || []).map((g) => ({ spellLevel: g.spellLevel, list: [...g.list] })), blendedSpells: [...(row.blendedSpells || [])],
      })
      continue
    }
    const merge = (target, source) => {
      for (const g of source || []) {
        const at = target.find((x) => x.spellLevel === g.spellLevel)
        if (!at) target.push({ spellLevel: g.spellLevel, list: [...g.list] })
        else for (const name of g.list) if (!at.list.includes(name)) at.list.push(name)
      }
    }
    merge(hit.spells, row.spells)
    merge(hit.prepared, row.prepared)
  }
  return out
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
  const kept = view.character.spellcasting?.kept || {}
  const overrides = kept.focusSources || {}
  const focus = {}
  const traditions = {}
  const seen = { cantrip: new Set(), spell: new Set() }
  for (const [as, source] of Object.entries(sources)) {
    const rank = view.sheet.stats[`spell-dc:focus:${as}`]?.rank ?? source.rank
    // An imported block names the source's tradition when the rules leave it open (a summoner's eidolon).
    const meta = overrides[as]
    const tradition = meta?.tradition || source.tradition
    const ability = meta?.ability || source.attribute
    // Pathbuilder's own place for a spell without a tradition.
    const [traditionKey, abilityKey] = tradition ? [tradition, ability] : ['Unassigned', 'General']
    const at = ((focus[traditionKey] ??= {})[abilityKey] ??= {
      abilityBonus: tradition && actor.attributes[abilityKey] ? actor.attributes[abilityKey].modifier : 0, proficiency: 0, itemBonus: 0, focusCantrips: [], focusSpells: [],
    })
    if (tradition) {
      at.proficiency = Math.max(at.proficiency, rankOf(rank))
      traditions[tradition] = Math.max(traditions[tradition] || 0, rank)
    }
    for (const s of spells.filter((x) => x.as === as)) {
      const into = s.cantrip ? at.focusCantrips : at.focusSpells
      const seenIn = s.cantrip ? seen.cantrip : seen.spell
      if (!seenIn.has(s.name)) { seenIn.add(s.name); into.push(s.name) }
    }
  }
  // Blocks and spells the rules don't grant, as the import kept them: the export repeats Pathbuilder's own place for them.
  for (const block of kept.focus || []) {
    const tradition = block.tradition || 'Unassigned'
    const ability = block.ability || 'General'
    const at = ((focus[tradition] ??= {})[ability] ??= {
      abilityBonus: Number(block.abilityBonus) || 0, proficiency: Number(block.proficiency) || 0, itemBonus: Number(block.itemBonus) || 0, focusCantrips: [], focusSpells: [],
    })
    for (const [names, kind] of [[block.focusCantrips || [], 'cantrip'], [block.focusSpells || [], 'spell']]) {
      const into = kind === 'cantrip' ? at.focusCantrips : at.focusSpells
      for (const name of names) if (!seen[kind].has(name)) { seen[kind].add(name); into.push(name) }
    }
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
      // An imported caster kept as its own source (no rules source gives it) keeps Pathbuilder's name as it came.
      : caster.kind === 'custom' && clashes(source.name, taken) && !source.unsupported ? `${source.name} (custom)` : source.name
    if (source.type === 'spontaneous') {
      const marked = Object.entries(source.signature).reduce((n, [r, ids]) => n + ids.filter((id) => source.repertoire[r]?.some((x) => x.id === id)).length, 0)
      if (marked) losses.push(out(`${marked} signature spell${marked === 1 ? '' : 's'}`, name))
    }
    return casterEntries(view.build.book, source, caster, name, ranks[i], view.level)
  })
  spellCasters.push(...eidolonEntries(view, casters, ranks), ...innateEntries(view, losses), ...itemEntries(view, proficiency, losses))
  const casting = Object.fromEntries(TRADITIONS.map((t) => [`casting${capital(t)}`, rankOf(proficiency[t])]))
  return { spellCasters, focus, focusPoints, casting, losses }
}
