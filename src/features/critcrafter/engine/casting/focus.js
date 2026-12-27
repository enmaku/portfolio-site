// Focus and innate spells: which the character has, and what each casts them with.
//   focusOf(actor, entries) -> { spells: [{ spell, name, rank, cantrip, as, from, entry }], sources: { as: { name, tradition, attribute, rank, rankFrom } } }
// A source's proficiency is its own: the class's for the character's own class, else the archetype's (trained, then what its
// Expert and Master Spellcasting feats give). Player Core, "Focus Spells".
import { applies } from '../numbers/actor.js'
import { isCantrip } from './spells.js'
import { fromDedication } from '../prerequisites/dedication.js'

export const CANTRIP_RANK = (level) => Math.ceil(level / 2)

const tables = (book) => book.list('table').filter((t) => t.focusLines)
export const focusSource = (book, as) => tables(book).flatMap((t) => t.sources || []).find((s) => s.as === as)

/** The rows of a kind that are the character's: the domain named, or those of the entries it has. */
function rowsOf(book, entries, line, domain) {
  const rows = tables(book).flatMap((t) => t.focusLines).filter((r) => r.from === line)
  if (line === 'domain') return rows.filter((r) => r.key === domain)
  // Order Explorer grants another order's feature, but "you don't gain any of the other benefits of the order you chose":
  // that order's spell comes only from Order Magic.
  const own = entries.filter((e) => e.parent?.entry.id !== 'feat:order-explorer').map((e) => e.entry.id)
  return rows.filter((r) => own.includes(r.key))
}

/** The tradition of a source: the table's, what a bloodline or eidolon names or the player chose in it, or a patron's. */
function traditionOf(actor, entries, source) {
  if (source.tradition) return source.tradition
  // The eidolon's tradition as the caster reads it: a Dragon Eidolon's is chosen in it and has no focus row.
  const eidolon = source.traditionFrom === 'summoner-eidolon' && actor.data.flags.system.eidolon?.tradition
  if (eidolon) return eidolon
  if (source.traditionFrom) {
    const rows = rowsOf(actor.book, entries, source.traditionFrom)
    for (const row of rows) {
      const chosen = row.tradition || Object.values(entries.find((e) => e.entry.id === row.key).selected).find((v) => v?.tradition)?.tradition
      if (chosen) return chosen
    }
  }
  const alias = actor.data.system.proficiencies.aliases?.[source.as]
  if (alias) return alias
  return ['arcane', 'divine', 'occult', 'primal'].find((t) => actor.options.set.has(`focus-tradition:${source.as}:${t}`)) || null
}

function proficiencyOf(actor, entries, as) {
  let rank = 1
  let from = null
  const raise = (to, name) => { if (to > rank || (!from && to === rank)) { rank = Math.max(rank, to); from = name } }
  if (actor.data.class?.slug === as) {
    for (const { entry } of entries) {
      const s = entry.system
      if (entry.category === 'class') raise(s.spellcasting || 0, entry.name)
      if (entry.category !== 'class' && entry.category !== 'classFeature') continue
      raise(s.subfeatures?.proficiencies?.spellcasting?.rank || 0, entry.name)
      for (const r of s.rules || []) if (r.key === 'ActiveEffectLike' && r.path === 'system.proficiencies.spellcasting.rank' && applies(actor, r, []) === true) raise(Number(r.value) || 0, entry.name)
    }
  } else {
    for (const { entry } of entries) {
      if (entry.id === `feat:expert-${as}-spellcasting`) raise(2, entry.name)
      if (entry.id === `feat:master-${as}-spellcasting`) raise(3, entry.name)
    }
  }
  return { rank, rankFrom: from }
}

export function focusOf(actor, inPlay) {
  // A second bloodline (Crossblooded Evolution) gives its blood magic only. What a dedication gave (a school, a bloodline)
  // grants no focus spell by itself, but a feat of the archetype that does (Arcane School Spell) finds it.
  const given = new Set(inPlay.filter((e) => !fromDedication(e)).map((e) => e.entry.id))
  const entries = inPlay.filter((e) => e.parent?.entry.id !== 'feat:crossblooded-evolution')
  const barred = new Set(inPlay.map((e) => e.entry.id).filter((id) => !given.has(id)))
  const spells = new Map()
  const sources = {}
  for (const f of actor.facts) {
    if (f.kind !== 'focus' || barred.has(f.entry) || applies(actor, f, []) !== true) continue
    const ids = f.spell ? [f.spell] : rowsOf(actor.book, entries, f.line, f.domain).map((r) => r[f.step]).filter(Boolean)
    const source = focusSource(actor.book, f.as)
    for (const id of ids) {
      const spell = actor.book.get(id)
      if (!spell || !source || spells.has(spell.id)) continue
      const cantrip = isCantrip(spell)
      // Focus spells are heightened as cantrips are.
      // Splinter Faith: a domain on neither of the deity's lists is a rank lower.
      const lower = f.line === 'domain' && actor.data.system.details.deities?.outside?.includes(f.domain) ? 1 : 0
      spells.set(spell.id, { spell: spell.id, name: spell.name, rank: Math.max(1, CANTRIP_RANK(actor.level) - lower), cantrip, as: f.as, from: f.from, entry: f.entry })
      sources[f.as] ??= { name: source.name, tradition: traditionOf(actor, entries, source), attribute: source.ability, ...proficiencyOf(actor, entries, f.as) }
    }
  }
  return { spells: [...spells.values()], sources }
}

/** The pool holds a point for each focus spell that isn't a cantrip, and what features add, 3 at most. */
export const POOL_MAX = 3
