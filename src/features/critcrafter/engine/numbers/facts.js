// The sheet's fields that aren't single numbers, from the facts rule elements left on the actor. A fact whose predicate depends
// on play goes to `situational`, never into the field.
import { applies } from './actor.js'
import { evaluate } from '../rules/formula.js'
import { words, RANKS } from '../text/labels.js'

const ACUITY = { precise: 2, imprecise: 1, vague: 0 }
const HALF_LAND = /^floor\(@actor\.system\.movement\.speeds\.land\.value\/2\)$/
const reach = (f) => f.range ?? Infinity

/** The proficiency rank a CriticalSpecialization predicate asks of a weapon, if it names one. */
function rankAsked(predicate) {
  return [predicate].flat().map((s) => {
    if (!s || typeof s !== 'object') return null
    if (s.gte?.[0] === 'item:proficiency:rank') return s.gte[1]
    return rankAsked(Object.values(s).flat())
  }).find(Boolean) ?? null
}

function text(f) {
  if (f.kind === 'sense') return `${words(f.type)}${f.range ? ` ${f.range} ft` : ''}`
  // Half the land Speed of that moment, bonuses and all, which only play knows (panache raises it): said, not worked out.
  if (f.kind === 'speed' && HALF_LAND.test(f.value)) return `${words(f.type)} Speed half your land Speed`
  if (f.kind === 'speed') return `${words(f.type)} Speed ${evaluate(f.value, f.lookup) ?? ''}`.trim()
  if (['resistance', 'weakness', 'immunity'].includes(f.kind)) return `${words(f.kind)} ${words(f.type)}${f.value ? ` ${f.value}` : ''}`
  if (f.kind === 'change') return f.what
  if (f.kind === 'tempHp') return `${f.value} temporary Hit Points`
  if (f.kind === 'fastHealing') return `Fast healing ${f.value}`
  if (f.kind === 'critical') {
    const rank = rankAsked(f.predicate)
    return rank ? `Critical specialization effects for weapons you have ${RANKS[rank]?.toLowerCase() ?? `rank ${rank}`} proficiency with` : 'Critical specialization effects'
  }
  return words(f.slug || f.kind)
}

// A Wellspring Gnome or Makari Lizardfolk changes the tradition of what the ancestry's other entries give; the heritage has
// the last word over a feat's choice (Bone Magic), so overrides tied to a prerequisite come first.
function traditionOf(actor, fact, entry) {
  let tradition = fact.tradition
  const changes = actor.facts.filter((f) => f.kind === 'innateTradition').sort((a, b) => !!b.prerequisite - !!a.prerequisite)
  for (const c of changes) {
    const of = entry.system.traits?.value?.includes(c.trait) || entry.system.ancestry?.slug === c.trait
    const asks = !c.prerequisite || (entry.system.prerequisites?.value || []).some((p) => p.value.includes(c.prerequisite))
    if (of && asks && (!c.from_ || c.from_ === tradition)) tradition = c.to
  }
  return tradition
}

/** Spells from heritages and feats: { entry, from, spell, name, rank, tradition, uses, per, casting, pool }. */
export const innateOf = (actor, facts) => facts.map((f) => {
  const spell = actor.book.get(f.spell)
  if (!spell) return null
  const cantrip = spell.system.traits?.value?.includes('cantrip')
  return {
    entry: f.entry, from: f.from, spell: spell.id, name: spell.name, rank: f.rank ?? (cantrip ? Math.ceil(actor.level / 2) : spell.system.level.value),
    tradition: traditionOf(actor, f, actor.book.get(f.entry)), uses: f.uses, per: f.per, casting: f.casting, pool: f.pool,
  }
}).filter(Boolean)

export function factsOf(actor) {
  const sys = actor.data.system
  const on = []; const situational = []
  for (const f of actor.facts) {
    if (f.kind === 'map') continue // shown on the Strikes it fits
    if (f.kind === 'innateTradition') continue // read with the spells it changes
    if (f.kind === 'focus') continue // casting/focus.js
    const answer = applies(actor, f, [])
    if (answer === true) on.push(f)
    else if (answer === null) situational.push({ kind: f.kind, label: text(f), from: f.from, entry: f.entry })
  }
  const of = (kind) => on.filter((f) => f.kind === kind)

  const senses = {}
  for (const f of of('sense')) {
    const was = senses[f.type]
    if (was && (reach(was) > reach(f) || (reach(was) === reach(f) && ACUITY[was.acuity] >= ACUITY[f.acuity]))) { was.from.push(f.from); continue }
    senses[f.type] = { type: f.type, label: words(f.type), acuity: f.acuity, range: f.range, from: [...(was?.from || []), f.from] }
  }

  /** Of one type only the highest counts (Player Core, "Resistances and Weaknesses"). */
  const highest = (kind) => {
    const removed = new Set(of(kind).filter((f) => f.remove).map((f) => f.type))
    const best = {}
    for (const f of of(kind)) if (!f.remove && !removed.has(f.type) && (kind === 'immunity' || f.value > 0) && !(best[f.type] && best[f.type].value >= f.value)) {
      best[f.type] = { type: f.type, label: words(f.type), ...(kind === 'immunity' ? {} : { value: f.value }), from: f.from, ...(f.exceptions ? { exceptions: f.exceptions } : {}) }
    }
    return Object.values(best)
  }

  const resources = Object.fromEntries(Object.entries(sys.resources).map(([k, v]) => [k, { max: v.max }]))
  // Of two pools of one kind (an alchemist investigator's vials) the larger counts.
  for (const f of of('resource')) {
    const max = Math.max(f.max, sys.resources.versatileVials && f.slug === 'versatile-vials' ? f.max + sys.resources.versatileVials.max : f.max)
    if (!(resources[f.slug]?.max >= max)) resources[f.slug] = { max, level: f.level, from: f.from }
  }
  delete resources.versatileVials

  const crafting = {}
  for (const f of of('crafting')) crafting[f.slug] = { slug: f.slug, label: words(f.slug), maxSlots: sys.crafting.entries[f.key]?.maxSlots || 0, isDailyPrep: f.isDailyPrep || !!crafting[f.slug]?.isDailyPrep, craftableItems: f.craftableItems, from: f.from }

  return {
    innate: innateOf(actor, of('innate')),
    senses: Object.values(senses), defences: { resistances: highest('resistance'), weaknesses: highest('weakness'), immunities: highest('immunity') },
    situational, reach: sys.attributes.reach.base, restBonus: sys.attributes.restBonus || 0, refocusAll: !!actor.data.flags.system.refocusAll, dying: { ...sys.attributes.dying }, familiarAbilities: sys.attributes.familiarAbilities.value,
    bulk: { ...actor.data.inventory.bulk }, resources, crafting: Object.values(crafting),
    tempHp: of('tempHp').map((f) => ({ value: f.value, from: f.from })), fastHealing: of('fastHealing').map((f) => ({ value: f.value, type: f.type, from: f.from })),
  }
}
