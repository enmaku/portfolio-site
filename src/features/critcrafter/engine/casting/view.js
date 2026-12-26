// What the Spells tab and tests read of each spellcasting source, at the character's level.
//   { key, kind, type, name, tradition, ability, table: { name, cite, slots, curriculum }, ranks, slots, modifiers, used,
//     cantripSlots, cantrips, spellbook, prepared, curriculum, issues }
// `slots` is what there is per rank (the table, the curriculum slot and the custom modifier together), `table.slots` the table's
// share and `modifiers` the custom one. Spells are refs { id, name }. `curriculum` is the ids of the school's spells.
import { castersOf, perDay, sourceOf, spellbookOf } from './casters.js'
import { spellRank, traditionsOf } from './spells.js'

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

export function castingOf(view) {
  const { build, character, level } = view
  const { stats } = view.sheet
  // Adapted Cantrip and Adaptive Adept: a spell of another tradition that is one of the class's from then on.
  const adapted = view.sheet.innate.filter((r) => r.casting === 'class').map((r) => ({ id: r.spell, name: r.name }))
  return castersOf(build).map((caster) => {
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
      ranks, slots, modifiers, used,
      cantripSlots: day.cantrips, cantrips: record?.cantrips || [], spellbook: withAdapted(spellbookOf(character, caster.key, level), adapted), prepared: record?.prepared || {},
      adapted: adapted.map((r) => r.id),
      curriculum: Object.values(caster.curriculum || {}).flat(),
    }
    return { ...source, issues: issuesOf(build.book, source) }
  })
}

const withAdapted = (book, adapted) => [...book, ...adapted.filter((a) => !book.some((r) => r.id === a.id))]

/** What a prepared source allows and flags: { text } in the order of the list. */
function issuesOf(book, c) {
  const out = []
  const known = new Set(c.spellbook.map((r) => r.id))
  const off = (entry) => { if (entry && !traditionsOf(entry).includes(c.tradition) && !c.curriculum.includes(entry.id) && !c.adapted.includes(entry.id)) out.push(`${entry.name} is not on the ${c.tradition} list`) }
  const over = c.cantrips.length - c.cantripSlots
  if (over < 0) out.push(`${plural(-over, 'cantrip')} not prepared`)
  if (over > 0) out.push(`${plural(over, 'cantrip')} over the limit`)
  for (const ref of c.cantrips) {
    off(book.get(ref.id))
    // A school grants a curriculum cantrip each day; the book text adds none to the spellbook for it.
    if (!known.has(ref.id) && !c.curriculum.includes(ref.id)) out.push(`${ref.name} is not in the spellbook`)
  }
  for (const rank of c.ranks) {
    const list = c.prepared[rank] || []
    const max = c.slots[rank]
    if (list.length < max) out.push(`Rank ${rank}: ${plural(max - list.length, 'slot')} unprepared`)
    if (list.length > max) out.push(`Rank ${rank}: ${list.length} prepared, only ${plural(max, 'slot')}`)
    const spare = c.table.curriculum[rank] || 0
    if (spare && list.length > max - spare && !list.some((r) => c.curriculum.includes(r.id))) out.push(`Rank ${rank}: one slot takes only a curriculum spell`)
    for (const ref of list) {
      const entry = book.get(ref.id)
      off(entry)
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
