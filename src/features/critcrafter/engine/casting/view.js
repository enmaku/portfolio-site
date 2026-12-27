// What the Spells tab and tests read of each spellcasting source, at the character's level.
//   { key, kind, type, name, tradition, ability, table: { name, cite, slots, curriculum }, ranks, slots, modifiers, used,
//     cantripSlots, cantrips, issues,
//     spellbook, prepared, curriculum,          prepared
//     fromList, granted, font                   prepared from the whole list: `spellbook` is then the spells at hand (the
//                                               deity's `granted`, the font's, those added and those prepared), and a font's
//                                               ids are the `curriculum` its restricted slots take
//     repertoire, repSize, signature, signing } spontaneous
// `slots` is what there is per rank (the table, the curriculum slot and the custom modifier together), `table.slots` the table's
// share and `modifiers` the custom one. Spells are refs { id, name }. `curriculum` is the ids of the school's spells.
// `repertoire` is { rank: [{ id, name, rank, from }] } (see repertoireOf), `repSize` how many each rank holds, `signature`
// { rank: [ids] } and `signing` what the class allows ({ extra, maxRank }), null before it has signature spells.
import { castersOf, perDay, sourceOf, spellbookOf, repertoireOf } from './casters.js'
import { isCantrip, spellRank, traditionsOf } from './spells.js'

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

export function castingOf(view) {
  const { build, character, level } = view
  const { stats } = view.sheet
  // Adapted Cantrip and Adaptive Adept: a spell of another tradition that is one of the class's from then on.
  const adapted = view.sheet.innate.filter((r) => r.casting === 'class').map((r) => ({ id: r.spell, name: r.name }))
  const casters = castersOf(build, level)
  const classed = casters.some((c) => c.kind === 'class')
  return casters.map((caster) => {
    const own = caster.kind === 'custom'
    const mine = !own && (!classed || caster.kind === 'class') ? adapted : []
    const day = perDay(caster, level)
    const record = sourceOf(character, caster.key)
    const prefix = `spell-slots:${caster.key}:`
    const modifiers = Object.fromEntries(character.modifiers.filter((m) => m.stat.startsWith(prefix)).map((m) => [m.stat.slice(prefix.length), m.amount]))
    const slots = Object.fromEntries(Object.entries(stats).filter(([key]) => key.startsWith(prefix)).map(([key, s]) => [key.slice(prefix.length), s.value]))
    // A rank the table gives stays in the list at 0, so its modifier can be taken back.
    const ranks = Object.keys(slots).map(Number).filter((r) => r in day.slots || slots[r] > 0).sort((a, b) => a - b)
    const spent = character.table.casting?.[caster.key]?.slots || {}
    const used = Object.fromEntries(ranks.map((r) => [r, Math.min(spent[r] || 0, slots[r])]).filter(([, n]) => n))
    const source = {
      key: caster.key, kind: caster.kind, type: caster.type, name: caster.name, tradition: caster.tradition, ability: caster.ability,
      table: { name: caster.table.name, cite: `${caster.table.title}, ${caster.table.source}`, slots: day.slots, curriculum: day.curriculum },
      ranks, slots, modifiers, used, cantripSlots: day.cantrips, adapted: mine.map((r) => r.id), ...(own && { custom: true }), ...(record?.unsupported && { unsupported: record.unsupported }),
    }
    if (caster.type === 'spontaneous') {
      Object.assign(source, repertoire(view, caster, record, day, mine))
      evolve(view, caster, record, source)
      return { ...source, issues: forgiven(caster, repertoireIssues(build.book, source)) }
    }
    const { font, fromList } = caster
    Object.assign(source, {
      also: caster.also || [], cantrips: record?.cantrips || [], prepared: record?.prepared || {},
      curriculum: font ? font.ids : Object.values(caster.curriculum || {}).flat(),
      spellbook: withAdapted(withAdapted(taughtRefs(build.book, caster), spellbookOf(character, caster.key, level)), mine),
      ...(caster.taught?.length && { taught: caster.taught }),
      ...(font && { font: font.name }),
    })
    if (fromList) Object.assign(source, atHand(build.book, caster, source, ranks))
    Object.assign(source, { uses: extraUses(view, caster, ranks) })
    return { ...source, issues: issuesOf(build.book, source) }
  })
}

const taughtRefs = (book, caster) => (caster.taught || []).map((id) => ({ id, name: book.get(id).name }))

const withAdapted = (book, adapted) => [...book, ...adapted.filter((a) => !book.some((r) => r.id === a.id))]

/** What a caster without a spellbook has at hand to prepare. */
function atHand(book, caster, source, ranks) {
  const top = Math.max(0, ...ranks)
  const ref = (id) => ({ id, name: book.get(id).name })
  const granted = (caster.granted || []).filter((s) => s.rank <= top && book.get(s.id))
  const always = [...(caster.font?.ids || []), ...granted.map((s) => s.id)].map(ref)
  const prepared = Object.values(source.prepared).flat()
  return { fromList: true, granted, spellbook: withAdapted(withAdapted(always, source.spellbook), prepared) }
}

function repertoire({ build, character, level }, caster, record, day, adapted) {
  const own = repertoireOf(build.book, character, caster, level)
  // An adapted spell is in the repertoire by itself and counts toward its size: it takes the place of one the player drops.
  const extras = adapted.map((a) => ({ ...a, rank: isCantrip(build.book.get(a.id)) ? 0 : spellRank(build.book.get(a.id)), from: 'granted' }))
  const known = [...own.filter((r) => !extras.some((a) => a.id === r.id && a.rank === r.rank)), ...extras]
  const by = {}
  for (const ref of known) if (ref.rank) (by[ref.rank] ||= []).push(ref)
  // A feat that widens the repertoire (Greater Mental Evolution) adds to every rank the character casts.
  const rows = [caster.table.repertoireFeat || []].flat()
  const has = build.inPlay(level).map((e) => e.entry.id)
  const extra = rows.filter((row) => has.includes(row.feat)).reduce((sum, row) => sum + row.perRank, 0)
  // Spells a feat adds on top of the count, which are signature spells for good (Faceless Trickster).
  const added = known.filter((r) => caster.extra?.includes(r.id) && r.from === 'granted')
  // Signature spells the player can't unmark: those, or the whole repertoire (Ultimate Polymath).
  const locked = {}
  for (const ref of caster.signature?.all ? known : added) if (ref.rank) (locked[ref.rank] ||= []).push(ref.id)
  return {
    cantripSlots: day.cantrips + (caster.psiCantrips?.length || 0),
    cantrips: known.filter((r) => !r.rank), repertoire: by,
    repSize: Object.fromEntries(Object.entries(day.repertoire).map(([r, n]) => [r, n + extra + added.filter((a) => a.rank === Number(r)).length])),
    signature: record?.signature || {}, locked, signing: caster.signature, also: caster.also || [],
  }
}

/** The highest rank a feat's extra slot or spell may be of: Bloodline Paragon's 10th-rank slot gives no others. */
const EXTRA_RANK = 9

/**
 * What feats add to a source's day as a count (table `extras`: `kind` "slot" or "uses"): [{ key, name, hint, max, used, rank, spells }].
 * An extra slot is a rank the highest the source has (Conjurer of Corpses), for the spells named only.
 */
function extraUses(view, caster, ranks, topRank = Math.min(EXTRA_RANK, Math.max(0, ...ranks))) {
  const { build, character } = view
  const spent = character.table.casting?.[caster.key]?.extra || {}
  return (caster.extras || []).filter((x) => (x.kind === 'slot' && (!x.spells || x.spells.length)) || x.kind === 'uses').map((x) => {
    const max = x.uses || 1
    const slot = x.kind === 'slot'
    const spells = (x.spells || []).map((id) => ({ id, name: build.book.get(id)?.name })).filter((s) => s.name)
    return { key: x.feat, name: x.name, hint: slot ? `An extra rank ${topRank} slot for ${spells.map((s) => s.name).join(' or ')} only` : x.hint, max, used: Math.min(spent[x.feat] || 0, max), ...(slot && { rank: topRank, spells }) }
  })
}

/**
 * What feats add to a spontaneous source (table `extras`):
 *   uses         [{ key, name, hint, max, used, rank?, spells? }] counted a day; an extra slot names its rank and spells
 *   daily        [{ key, name, hint, tradition, trait, unknown, spell: { id, name, rank } | null }] chosen each day
 *   crossblooded { name, max, chosen, options: [{ id, name, on }] } the second bloodline's gifts, in the repertoire when chosen
 */
function evolve(view, caster, record, source) {
  const { build, character } = view
  const book = build.book
  const extras = caster.extras || []
  const top = Math.min(EXTRA_RANK, Math.max(0, ...source.ranks))
  source.uses = extraUses(view, caster, source.ranks, top)

  const second = extras.find((x) => x.kind === 'crossblooded')
  if (second) {
    const picked = record?.crossblooded || []
    const options = Object.values(second.gifts || {}).map((id) => ({ id, name: book.get(id)?.name, on: picked.includes(id) })).filter((o) => o.name)
    const chosen = options.filter((o) => o.on)
    source.crossblooded = { name: second.name, max: second.count, chosen: chosen.length, options }
    for (const { id, name } of chosen) {
      // Heightened to the highest rank the character casts.
      const rank = isCantrip(book.get(id)) ? 0 : top
      const list = rank ? (source.repertoire[rank] ||= []) : source.cantrips
      if (list.some((r) => r.id === id)) continue
      list.push({ id, name, rank, from: 'granted' })
      if (rank) source.repSize[rank] = (source.repSize[rank] ?? 0) + 1
      else source.cantripSlots += 1
      source.also = [...source.also, id]
    }
  }

  const today = character.table.casting?.[caster.key]?.daily || {}
  source.daily = extras.filter((x) => x.kind === 'daily').map((x) => ({ key: x.feat, name: x.name, hint: x.hint, tradition: x.tradition, trait: x.trait || null, unknown: !!x.unknown, spell: today[x.feat] || null }))
  for (const { key, spell } of source.daily) {
    if (!spell || !book.get(spell.id)) continue
    const list = spell.rank ? (source.repertoire[spell.rank] ||= []) : source.cantrips
    if (!list.some((r) => r.id === spell.id)) {
      list.push({ id: spell.id, name: spell.name, rank: spell.rank, from: 'daily' })
      if (spell.rank) source.repSize[spell.rank] = (source.repSize[spell.rank] ?? 0) + 1
      else source.cantripSlots += 1
    } else if (spell.rank && key === 'feat:arcane-evolution') {
      // Known already: a signature spell for the day, which takes none of the class's own marks.
      source.signature = { ...source.signature, [spell.rank]: [...new Set([...(source.signature[spell.rank] || []), spell.id])] }
      source.signing &&= { ...source.signing, ...(source.signing.total ? { total: source.signing.total + 1 } : { extra: source.signing.extra + 1, any: true }) }
    }
  }
}

/** Mysterious Repertoire (table `extras`, kind "offlist"): that many spells off the tradition's list are allowed. */
function forgiven(caster, issues) {
  let spare = (caster.extras || []).find((x) => x.kind === 'offlist')?.count || 0
  return issues.filter((i) => !(spare && / is not on the \w+ list$/.test(i) && spare--))
}

/** Off the tradition's list, unless the bloodline grants it. */
function offList(book, c, ref) {
  const entry = book.get(ref.id)
  return entry && c.tradition && ref.from !== 'granted' && !c.also.includes(ref.id) && !traditionsOf(entry).includes(c.tradition) ? [`${entry.name} is not on the ${c.tradition} list`] : []
}

/** What a repertoire is short of, or holds that the rules don't give. */
function repertoireIssues(book, c) {
  const out = []
  if (!c.custom && c.cantrips.length !== c.cantripSlots) out.push(`Cantrips known: ${c.cantrips.length} of ${c.cantripSlots}`)
  for (const ref of c.cantrips) out.push(...offList(book, c, ref))
  const ranks = [...new Set([...c.ranks, ...Object.keys(c.repertoire).map(Number)])].sort((a, b) => a - b)
  for (const rank of ranks) {
    const list = c.repertoire[rank] || []
    if (!c.ranks.includes(rank)) out.push(`Rank ${rank} repertoire (${list.map((r) => r.name).join(', ')}) has no slots`)
    else if (!c.custom && list.length !== (c.repSize[rank] ?? 0)) out.push(`Rank ${rank} repertoire: ${list.length} of ${c.repSize[rank] ?? 0}`)
    for (const ref of list) {
      const entry = book.get(ref.id)
      out.push(...offList(book, c, ref))
      if (entry && spellRank(entry) > rank) out.push(`${ref.name} is rank ${spellRank(entry)}, above the rank ${rank} it is known at`)
    }
  }
  if (!c.signing || c.signing.all) return [...new Set(out)]
  // An archetype gives a number of signature spells, whatever their ranks.
  if (c.signing.total) {
    const marked = Object.entries(c.signature).flatMap(([rank, ids]) => ids.filter((id) => c.repertoire[rank]?.some((r) => r.id === id)))
    if (marked.length > c.signing.total) out.push(`${plural(marked.length, 'signature spell')}, only ${c.signing.total} allowed`)
    return [...new Set(out)]
  }
  // One signature spell a rank, and the extra ones a feat gives, which are of a low base rank.
  let extra = 0
  for (const [rank, ids] of Object.entries(c.signature)) {
    const marked = ids.filter((id) => !c.locked[rank]?.includes(id) && c.repertoire[rank]?.some((r) => r.id === id))
    if (marked.length < 2) continue
    extra += marked.length - 1
    const high = marked.filter((id) => spellRank(book.get(id) || { system: {} }) > c.signing.maxRank)
    if (!c.signing.any && c.signing.extra && high.length > 1) out.push(`Rank ${rank}: an extra signature spell is of rank ${c.signing.maxRank} or lower`)
  }
  if (extra > c.signing.extra) out.push(c.signing.extra ? `${plural(extra, 'extra signature spell')}, only ${c.signing.extra} allowed` : 'Only one signature spell a rank')
  return [...new Set(out)]
}

/** What a prepared source allows and flags: { text } in the order of the list. */
function issuesOf(book, c) {
  const out = []
  const known = new Set(c.spellbook.map((r) => r.id))
  const off = (entry) => { if (entry && !traditionsOf(entry).includes(c.tradition) && !c.curriculum.includes(entry.id) && !c.also.includes(entry.id) && !c.adapted.includes(entry.id)) out.push(`${entry.name} is not on the ${c.tradition} list`) }
  const over = c.custom ? 0 : c.cantrips.length - c.cantripSlots
  if (over < 0) out.push(`${plural(-over, 'cantrip')} not prepared`)
  if (over > 0) out.push(`${plural(over, 'cantrip')} over the limit`)
  for (const ref of c.cantrips) {
    off(book.get(ref.id))
    // A school grants a curriculum cantrip each day; the book text adds none to the spellbook for it.
    if (!c.fromList && !known.has(ref.id) && !c.curriculum.includes(ref.id)) out.push(`${ref.name} is not in the spellbook`)
  }
  for (const rank of c.ranks) {
    const list = c.prepared[rank] || []
    const max = c.slots[rank]
    if (list.length < max) out.push(`Rank ${rank}: ${plural(max - list.length, 'slot')} unprepared`)
    if (list.length > max) out.push(`Rank ${rank}: ${list.length} prepared, only ${plural(max, 'slot')}`)
    const spare = c.table.curriculum[rank] || 0
    if (c.font) {
      const others = list.filter((r) => !c.curriculum.includes(r.id)).length
      if (spare && others > Math.max(0, max - spare)) out.push(`Rank ${rank}: ${spare} of the slots take only ${c.curriculum.map((id) => book.get(id).name).join(' or ')} (${c.font})`)
    } else if (spare && list.length > max - spare && !list.some((r) => c.curriculum.includes(r.id))) out.push(`Rank ${rank}: one slot takes only a curriculum spell`)
    for (const ref of list) {
      const entry = book.get(ref.id)
      off(entry)
      const gift = c.granted?.find((s) => s.id === ref.id)
      if (entry && gift && rank < gift.rank && !traditionsOf(entry).includes(c.tradition)) out.push(`${ref.name} is yours from rank ${gift.rank}`)
      if (entry && spellRank(entry) > rank) out.push(`${ref.name} is rank ${spellRank(entry)}, above the rank ${rank} slot`)
      if (!known.has(ref.id)) out.push(`${ref.name} is not in the spellbook`)
    }
  }
  const top = Math.max(0, ...c.ranks)
  for (const ref of c.spellbook) {
    const entry = book.get(ref.id)
    if (entry && spellRank(entry) > top) out.push(`${ref.name} (rank ${spellRank(entry)}) is above your highest slot rank`)
  }
  return [...new Set(out)]
}
