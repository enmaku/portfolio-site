// What a character has at one level, for prerequisites to ask about: entries, ranks, attributes, traits, senses, Speeds.
// A prerequisite is checked at its slot's own level, and never against what the pick itself brings.
//   true or false: "feat:x", "feature:x", "heritage:x", "class:x", "action:x", "self:trait:x", "self:size:med", "sense:scent", "speed:swim",
//     "language:muan", "divine-font:heal", "eidolon:tradition:occult", "chosen:feat:x:<its choice>", "rune:diacritic"
//   numbers: "<skill:x | save:x | perception | proficiency:light | weapon | weapon:group:bow | weapon:base:x | spellcasting>:rank", "attribute:str",
//     "languages", "class-hp", "with-trait:stance", "familiar-abilities", "kinetic-elements",
//     "sneak-attack-dice", "prepared-tactics", "focus-pool"
import { Options, test } from '../rules/predicate.js'
import { injectPredicate, inject } from '../rules/inject.js'
import { computeActor } from '../numbers/actor.js'
import { itemRank } from '../numbers/itemRank.js'
import { knownLanguages } from '../build/kinds/languages.js'
import { preparedTactics } from '../build/sources/tactics.js'
import { optionOf } from '../rulebook.js'
import { plain } from './names.js'
import { focusOf } from '../casting/focus.js'
import { deityOf, deityOptions, weaponsOf } from '../deities.js'

const KNOWN = ['ancestry:', 'heritage:', 'background:', 'class:', 'feat:', 'feature:', 'action:', 'self:', 'sense:', 'speed:', 'language:', 'divine-font:', 'chosen:', 'eidolon:', 'rune:', 'focus-spell:']

class Standing extends Options {
  constructor(list, number, maybe, known) { super(list, number, known); this.maybe = maybe }
  has(option) { return super.has(option) || (this.maybe.has(option) ? null : super.has(option)) }
}

const caches = new WeakMap()
/** @param {string[]} without slot ids whose pick, and all it brings, is left out */
export function standingAt(build, level, without = []) {
  if (!caches.has(build)) caches.set(build, new Map())
  const cache = caches.get(build)
  const key = [level, ...without].join('|')
  if (!cache.has(key)) cache.set(key, compute(build, level, new Set(without)))
  return cache.get(key)
}

const gives = ({ entry: { system: s } }) => s.rules?.length || s.trainedSkills || s.subfeatures
function compute(build, level, without) {
  const out = new Set()
  for (const e of build.entries) if (without.has(e.home) || out.has(e.parent)) out.add(e) // a parent always comes first
  const have = build.inPlay(level).filter((e) => !out.has(e))
  const actor = [...out].some((e) => e.level <= level && gives(e)) ? actorWithout(build, level, out) : build.at(level)

  const options = new Set(build.gained.filter((g) => g.inst.level <= level && !out.has(g.inst)).map((g) => g.option))
  const maybe = new Set()
  for (const e of have) for (const answer of [...Object.values(e.selected), ...Object.values(e.labels)]) if (typeof answer === 'string') options.add(`chosen:${optionOf(e.entry)}:${plain(answer).replace(/s$/, '')}`)
  for (const t of actor.traits) options.add(`self:trait:${t}`)
  if (actor.size) options.add(`self:size:${actor.size}`)
  const eidolon = actor.data.flags?.system?.eidolon?.tradition
  if (eidolon) options.add(`eidolon:tradition:${eidolon}`)
  const ancestry = have.find((e) => e.entry.category === 'ancestry')?.entry
  if (ancestry?.system.vision && ancestry.system.vision !== 'normal') options.add(`sense:${ancestry.system.vision}`)
  for (const inst of have) {
    for (const rule of inst.entry.system.rules || []) {
      if (rule.key !== 'Sense' && rule.key !== 'BaseSpeed') continue
      const ctx = { inst, actor: actor.data }
      const selector = inject(rule.selector, ctx)
      if (typeof selector !== 'string') continue
      const option = `${rule.key === 'Sense' ? 'sense' : 'speed'}:${selector.replace(/-speed$/, '')}`
      const now = test(injectPredicate(rule.predicate, ctx), actor.options)
      if (now) options.add(option)
      else if (now === null) maybe.add(option)
    }
  }
  for (const s of focusOf(actor, have).spells) options.add(`focus-spell:${s.spell.split(':')[1]}`)
  const languages = knownLanguages(build, level).map((l) => l.name || l.custom)
  for (const l of languages) options.add(`language:${l.toLowerCase()}`)

  // The deity of the class, or else the one the details name. With neither, what is asked about one is "not checked".
  const granted = have.find((e) => e.entry.category === 'deity')?.entry
  const deity = granted || deityOf(build, level)?.entry
  if (deity) for (const o of deityOptions(deity, build.book)) options.add(o)

  const number = (term) => {
    if (term === 'self:level') return level
    const rank = term.match(/^(.+):rank$/)?.[1]
    if (rank === 'deity-favored-weapon') return deity ? favoredRank(actor, build.book, deity) : null
    if (rank) return rankOf(rank, actor, build.book)
    if (term.startsWith('attribute:')) return actor.attributes[term.slice(10)]?.modifier ?? null
    if (term === 'languages') return languages.length
    if (term === 'class-hp') return have.find((e) => e.entry.category === 'class')?.entry.system.hp ?? null
    if (term === 'kinetic-elements') return [...options].filter((o) => /^kinetic-gate:(air|earth|fire|metal|water|wood)$/.test(o)).length
    if (term === 'sneak-attack-dice') return actor.data.flags?.system?.sneakAttackDamage?.number || 0
    if (term === 'prepared-tactics') return preparedTactics(build.book, have)
    if (term === 'focus-pool') return focusOf(actor, have).spells.filter((s) => !s.cantrip).length + (actor.data.system.resources.focus?.max || 0)
    if (term === 'familiar-abilities') return actor.data.system.attributes.familiarAbilities?.value || 0
    const traits = term.match(/^with-trait:(.+)$/)?.[1].split('+')
    return traits ? new Set(have.filter((e) => traits.every((t) => e.entry.system.traits?.value?.includes(t))).map((e) => e.entry)).size : null
  }
  return new Standing([...options], number, maybe, deity ? [...KNOWN, 'deity:'] : KNOWN)
}

// Ranks of earlier levels stay, so a pick kept in a lower level's numbers has to be left out from its own level on.
function actorWithout(build, level, out) {
  const first = Math.min(...[...out].map((e) => e.level))
  let actor = first > 1 ? build.at(first - 1) : null
  for (let l = first; l <= level; l++) actor = computeActor(build, l, actor, null, out)
  return actor
}

/** The best rank with the deity's favored weapon. */
function favoredRank(actor, book, deity) {
  const unarmed = actor.data.system.proficiencies.attacks.unarmed.rank
  const mine = { ...actor, data: actor.data, favoredWeapons: deity.system.deity.weapons, options: actor.options, rankFrom: actor.rankFrom }
  return Math.max(0, ...deity.system.deity.weapons.flatMap((slug) => (slug === 'fist' ? [unarmed] : weaponsOf(book, slug).map((e) => itemRank(mine, book, e).rank))))
}

function rankOf(key, actor, book) {
  const { system } = actor.data
  const [group, ...rest] = key.split(':')
  const id = rest.join(':')
  if (key === 'perception') return system.perception.rank
  if (key === 'spellcasting') return system.proficiencies.spellcasting.rank
  if (group === 'save') return system.saves[id]?.rank ?? null
  if (group === 'proficiency') return (system.proficiencies.attacks[id] || system.proficiencies.defenses[id])?.rank ?? null
  if (key === 'skill:lore') return Math.max(0, ...Object.entries(actor.skills).filter(([k]) => k.startsWith('lore:')).map(([, r]) => r))
  if (group === 'skill') {
    const stand = actor.data.flags.system.skillSubstitutions?.[id]
    const own = actor.skills[id]
    if (stand) return Math.max(own || 0, actor.skills[stand] || 0)
    return own ?? (Object.entries(actor.skills).find(([k]) => k.toLowerCase() === id.toLowerCase())?.[1] || 0) // a Lore typed in other letters
  }
  if (group !== 'weapon') return null
  const wanted = id.match(/^group:(.+)$/)?.[1]
  const base = id.match(/^base:(.+)$/)?.[1]
  const weapons = book.list('equipment').filter((e) => e.foundry.type === 'weapon' && (!wanted || e.system.group === wanted) && (!base || e.system.baseItem === base))
  return Math.max(...(wanted || base ? [] : [system.proficiencies.attacks.unarmed.rank]), 0, ...weapons.map((e) => itemRank(actor, book, e).rank))
}
