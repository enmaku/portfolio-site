// The casters that spellcasting archetypes give (table:spellcasting-archetype): a dedication is a source of its own, with its
// own slots, proficiency and spells, which grow with the Basic, Expert and Master Spellcasting and Breadth feats. Its rows are
// worked out from the levels those feats are had at, so everything else reads it like a class's table.
import { bloodlineOf } from './bloodline.js'
import { MAX_LEVEL, LEVELS } from '../build/levels.js'
import { deitySpells, eidolonTradition, patronTradition, taughtSpells, psiCantripsOf } from './casters.js'
import { attributesAt } from '../numbers/attributes.js'
import { keyAttributeOf } from '../build/boostGroups.js'

export function archetypeCasters(build, level) {
  const table = build.book.get('table:spellcasting-archetype')
  const out = []
  if (!table) return out
  const inPlay = build.inPlay(level)
  for (const archetype of table.archetypes) {
    const given = inPlay.find((e) => e.entry.id === archetype.dedication)
    if (!given) continue
    const slug = archetype.slug
    // The level each feat is had from.
    const had = new Map()
    for (const e of build.inPlay(MAX_LEVEL)) had.set(e.entry.id, Math.min(e.level, had.get(e.entry.id) ?? e.level))
    const at = (id, l) => had.get(id) <= l
    // The Summoner's archetype has no spells before Basic Summoner Spellcasting, which brings the cantrips.
    const since = archetype.startsWith ? had.get(archetype.benefits[archetype.startsWith]) : given.level
    if (!(since <= level)) continue
    const rows = LEVELS.map((l) => ({ level: l, cantrips: archetype.cantrips, slots: slotsAt(table, archetype, at, l) }))
    if (archetype.casting === 'spontaneous') for (const row of rows) row.repertoire = row.slots
    const benefits = table.rows.filter((b) => at(archetype.benefits[b.benefit], level))
    const top = benefits.at(-1)
    const signatures = benefits.filter((b) => level >= b.signatureAt).length
    const ability = archetype.abilityFrom === 'qualification' ? qualificationAbility(build, given.level) : archetype.ability
    const caster = {
      key: `archetype:${slug}`, kind: 'archetype', home: given.home, since, type: archetype.casting,
      tradition: archetype.tradition ?? null, ability, name: given.entry.name,
      // "You're trained in the spell attack modifier and spell DC statistics"; Expert and Master Spellcasting raise it.
      rank: top?.rank || 1, rankFrom: top && top.rank > 1 ? build.book.get(archetype.benefits[top.benefit])?.name : given.entry.name,
      table: { name: `${given.entry.name} spells per day`, title: table.title, source: table.source, rows, book: archetype.book, cantrips: archetype.cantrips, more: archetype.more },
    }
    if (archetype.traditionFrom === 'eidolon') caster.tradition = eidolonTradition(build, level)
    if (archetype.traditionFrom === 'patron') caster.tradition = patronTradition(build, level)
    // The dedication's own ChoiceSet of traditions (Eldritch Archer: "a tradition of your choice").
    if (archetype.traditionFrom === 'choice') caster.tradition = given.selected?.tradition ?? null
    // A lesson teaches the familiar here too; the dedication's own patron teaches nothing.
    const taughtTable = archetype.taughtBy && build.book.get(archetype.taughtBy)
    if (taughtTable?.taught) {
      Object.assign(caster, taughtSpells(build, taughtTable.taught, inPlay.filter((e) => e.parent !== given), level), taughtTable.taughtNote ? { taughtNote: taughtTable.taughtNote } : {})
    }
    let mind = null
    if (archetype.bloodline) {
      const own = inPlay.find((e) => e.parent === given && e.entry.system.traits?.otherTags?.includes(archetype.bloodline))
      const { tradition, gifts } = own ? bloodlineOf(build.book, own.entry, own.selected) : { tradition: null, gifts: {} }
      // The bloodline's spells are not added by themselves here: they are open to be chosen.
      Object.assign(caster, { bloodline: own?.entry || null, tradition: tradition ?? archetype.tradition ?? null, gifts: {}, also: Object.values(gifts) })
      mind = own || null
    }
    const psi = typeof archetype.psiCantrips === 'string' ? build.book.get(archetype.psiCantrips)?.psiCantrips : archetype.psiCantrips
    if (psi) caster.psiCantrips = psiCantripsOf(build, psi, level, { mind, own: false })
    // The bonded apparition: its spells can be prepared though off the list, and Apparition Magic adds a slot of each rank
    // but the two highest that takes only them.
    if (archetype.apparition) {
      const rows = build.book.get(archetype.apparition)?.apparitions || []
      const bonded = inPlay.find((e) => rows.some((r) => r.from === e.entry.id))
      const row = bonded && rows.find((r) => r.from === bonded.entry.id)
      if (row) {
        const spells = Object.entries(row.spells || {}).map(([rank, id]) => ({ rank: Number(rank), id }))
        Object.assign(caster, { granted: spells, also: spells.map((s) => s.id), apparition: bonded.entry })
        const withSlots = slotsAt(table, archetype, at, level).map((n, i) => [i + 1, n]).filter(([, n]) => n).map(([r]) => r)
        if (archetype.apparitionSlots && at(archetype.apparitionSlots, level) && withSlots) {
          const ranks = withSlots.slice(0, -2)
          caster.curriculum = Object.fromEntries(ranks.map((r) => [r, [row.spells?.[r]]]).filter(([, ids]) => ids[0]))
          caster.apparitionSlots = true
        }
      }
    }
    if (caster.type === 'prepared' && !archetype.book) caster.fromList = true
    // The deity's spells can be prepared once there are slots of the archetype's to hold them (Basic Cleric Spellcasting).
    if (archetype.deity && benefits.length) Object.assign(caster, deitySpells(build, level))
    if (caster.type === 'spontaneous') caster.signature = signatures ? { extra: 0, maxRank: 0, total: signatures } : null
    out.push(caster)
  }
  return out
}

/** The attribute a character qualified for the archetype with, where the dedication allows either of two (Psychic: Int or Cha). */
function qualificationAbility(build, level) {
  const { int, cha } = attributesAt(build, level)
  if (int.modifier !== cha.modifier) return int.modifier > cha.modifier ? 'int' : 'cha'
  return keyAttributeOf(build) === 'cha' ? 'cha' : 'int'
}

/** Slots by rank from 1st at a level: one for each rank the benefits have reached, and one more from the Breadth feat for
 * each but the two highest. */
function slotsAt(table, archetype, at, level) {
  const slots = []
  for (const b of table.rows) {
    if (!at(archetype.benefits[b.benefit], level)) continue
    for (const [rank, from] of Object.entries(b.slots)) if (level >= from) slots[rank - 1] = 1
  }
  if (at(archetype.breadth, level)) {
    const ranks = Object.keys(slots).map(Number)
    for (const r of ranks.slice(0, -2)) slots[r] += 1
  }
  return Array.from(slots, (n) => n || 0)
}
