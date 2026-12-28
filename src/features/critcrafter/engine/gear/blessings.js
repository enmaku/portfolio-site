// The champion's blessings of the devoted as they reach gear (Player Core 2, "Blessing of the Devoted"): the blessed armament's
// rune and critical specialization, the blessed shield's reinforcing rune, and Shield Paragon.
import { activeOnce, hostOf, isHandwraps, runeName } from './runes.js'
import { valueOf } from '../character.js'

export const ARMAMENT_ITEM = 'daily:armament'
export const ARMAMENT_RUNE = 'daily:armament-rune'
const LABEL = 'Blessed armament'

// The runes the armament can be given, and the feats that add to them (Player Core 2: Blessed Armament, Radiant Armament,
// Armament Paragon).
const BASE = ['fearsome', 'ghost-touch', 'returning', 'shifting', 'vitalizing']
const RADIANT = ['astral', 'brilliant']
const PARAGON = ['animated', 'fearsome-greater', 'grievous', 'keen', 'vitalizing-greater']
const BOTH = ['astral-greater', 'brilliant-greater']

/** @param {Set<string>} has entry ids in play @param {Set<string>|string[]} traits the character's */
export function armamentRunes(has, traits) {
  const [radiant, paragon] = [has.has('feat:radiant-armament'), has.has('feat:armament-paragon')]
  const sanctified = radiant ? ['holy', 'unholy'].filter((t) => [...traits].includes(t)) : []
  return [...BASE, ...(radiant ? [...RADIANT, ...sanctified] : []), ...(paragon ? PARAGON : []), ...(radiant && paragon ? BOTH : [])].map((slug) => `equipment:${slug}`)
}

/** Weapons and handwraps: what an armament can be. */
export const canBeArmament = (g) => !!g.entry && (hostOf(g) === 'weapon' || isHandwraps(g.entry))

// Player Core 2, "Blessed Shield": the reinforcing rune by level (minor, lesser at 7th ... supreme at 19th).
const REINFORCED_AT = [1, 7, 10, 13, 16, 19]
// Reinforcing runes and sturdy shields share these item levels.
const RUNE_LEVEL = [0, 4, 7, 10, 13, 16, 19]

/** { reinforcing, hardness }: the rune a blessed shield counts, and what is added to its Hardness instead when it has one. */
export function blessedShield(level, entry, reinforcing = 0) {
  const want = REINFORCED_AT.filter((at) => level >= at).length
  const sturdy = entry.id.startsWith('equipment:sturdy-shield') && entry.system.level.value === RUNE_LEVEL[want]
  return reinforcing >= want || sturdy ? { reinforcing, hardness: 1 } : { reinforcing: want, hardness: 0 }
}

const inPlay = (build, level) => new Set(build.inPlay(level).map((e) => e.entry.id))

function armamentRune(build, has, uid) {
  if (!has.has('classFeature:blessed-armament') || valueOf(build.character, ARMAMENT_ITEM) !== uid) return null
  const id = valueOf(build.character, ARMAMENT_RUNE)
  const entry = id && armamentRunes(has, ['holy', 'unholy']).includes(id) ? build.book.get(id) : null
  return entry && { ref: { id, name: entry.name }, index: null, name: `${runeName(entry)} (blessed)`, entry, status: 'active', blessed: true }
}

function withArmament(build, has, g) {
  if (!has.has('classFeature:blessed-armament') || !g.etched || valueOf(build.character, ARMAMENT_ITEM) !== g.uid) return g
  // It doesn't count toward the item's property runes, so it works whatever the slots hold.
  const rune = armamentRune(build, has, g.uid)
  const property = rune ? activeOnce([...g.etched.property, rune]) : g.etched.property
  return { ...g, etched: { ...g.etched, property, armament: { critical: true, rune: rune?.name || null, label: LABEL } } }
}

/** The armament's rune beside an item's runes as runesOn gives them (the rune screens); null for an item that takes none. */
export function withArmamentRune(build, level, g, runes) {
  if (!runes || valueOf(build.character, ARMAMENT_ITEM) !== g.uid) return runes
  const rune = armamentRune(build, inPlay(build, level), g.uid)
  return rune ? { ...runes, property: activeOnce([...runes.property, rune]) } : runes
}

function shielded(build, has, level, g) {
  if (g.kind !== 'shield' || !g.etched) return g
  // Player Core 2, "Shield Paragon": the shield you wield is always raised.
  const paragon = has.has('feat:shield-paragon') && g.held > 0
  if (!has.has('classFeature:blessed-shield')) return paragon ? { ...g, raised: true } : g
  const { reinforcing } = blessedShield(level, g.entry, g.etched.reinforcing)
  return { ...g, ...(paragon ? { raised: true } : {}), etched: { ...g.etched, reinforcing, counts: { ...g.etched.counts, reinforcing } } }
}

/** The gear as the blessings leave it. */
export function blessed(build, level, gear) {
  const has = inPlay(build, level)
  if (!['classFeature:blessed-armament', 'classFeature:blessed-shield', 'feat:shield-paragon'].some((id) => has.has(id))) return gear
  return gear.map((g) => shielded(build, has, level, withArmament(build, has, g)))
}
