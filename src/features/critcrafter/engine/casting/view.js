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
      ranks, slots, modifiers, used, cantripSlots: day.cantrips, adapted: mine.map((r) => r.id), ...(own && { custom: true }),
    }
    if (caster.type === 'spontaneous') {
      Object.assign(source, repertoire(view, caster, record, day, mine))
      return { ...source, issues: repertoireIssues(build.book, source) }
    }
    const { font, fromList } = caster
    Object.assign(source, {
      also: caster.also || [], cantrips: record?.cantrips || [], prepared: record?.prepared || {},
      curriculum: font ? font.ids : Object.values(caster.curriculum || {}).flat(),
      spellbook: withAdapted(spellbookOf(character, caster.key, level), mine),
      ...(font && { font: font.name }),
    })
    if (fromList) Object.assign(source, atHand(build.book, caster, source, ranks))
    return { ...source, issues: issuesOf(build.book, source) }
  })
}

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
  const { repertoireFeat: more } = caster.table
  const extra = more && build.inPlay(level).some((e) => e.entry.id === more.feat) ? more.perRank : 0
  return {
    cantrips: known.filter((r) => !r.rank), repertoire: by,
    repSize: Object.fromEntries(Object.entries(day.repertoire).map(([r, n]) => [r, n + extra])),
    signature: record?.signature || {}, signing: caster.signature, also: caster.also || [],
  }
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
  if (!c.signing) return [...new Set(out)]
  // An archetype gives a number of signature spells, whatever their ranks.
  if (c.signing.total) {
    const marked = Object.entries(c.signature).flatMap(([rank, ids]) => ids.filter((id) => c.repertoire[rank]?.some((r) => r.id === id)))
    if (marked.length > c.signing.total) out.push(`${plural(marked.length, 'signature spell')}, only ${c.signing.total} allowed`)
    return [...new Set(out)]
  }
  // One signature spell a rank, and the extra ones a feat gives, which are of a low base rank.
  let extra = 0
  for (const [rank, ids] of Object.entries(c.signature)) {
    const marked = ids.filter((id) => c.repertoire[rank]?.some((r) => r.id === id))
    if (marked.length < 2) continue
    extra += marked.length - 1
    const high = marked.filter((id) => spellRank(book.get(id) || { system: {} }) > c.signing.maxRank)
    if (c.signing.extra && high.length > 1) out.push(`Rank ${rank}: an extra signature spell is of rank ${c.signing.maxRank} or lower`)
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
