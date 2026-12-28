// (#673, #735 rune editing) What the rune screens ask about an item's runes, answered by the engine (engine/gear/runes.js).
import { RUNES } from './runeData.js'
import { itemInfo } from '../gear/catalog.js'
import { view } from '../store/session.js'
import { itemValue, usageProblem } from '../../engine/index.js'
import { isHandwraps } from '../../engine/gear/runes.js'

export const kindOf = (it) => {
  if (!it) return null
  if (it.kind === 'runestone') return 'stone'
  const c = itemInfo(it.id) || {}
  return c.weapon || isHandwraps(c.entry) ? 'weapon' : c.armor ? 'armor' : c.shield ? 'shield' : null
}
export const takesRunes = (it) => ['weapon', 'armor', 'shield'].includes(kindOf(it)) && !it.unsupported
export const baseName = (p) => p.replace(/ \((\w+)\)$/, '')
export const energyOf = (p) => (p.match(/ \((\w+)\)$/) || [])[1] || null
export const runeDef = (k, p) => (RUNES[k]?.props || []).find((r) => r.name === baseName(p))
export const isSpecific = (it) => !!itemInfo(it.id)?.specific
// An artifact's own potency can be past the last potency rune (Blackaxe's +4).
export const fundName = (k, slot, v) => (v ? RUNES[k]?.[slot]?.[v]?.name || (slot === 'pot' ? `+${v} ${k} potency` : '') : '')
export const FUND = { weapon: [['pot', 'Potency'], ['str', 'Striking']], armor: [['pot', 'Potency'], ['str', 'Resilient']], shield: [['reinf', 'Reinforcing']] }

const onItem = (it) => view.value?.runesOn(it.uid)

/** Runed armor that isn't invested: its runes do nothing. */
export const isInert = (it) => !!onItem(it)?.inert

/** Property-rune slots. */
export const slotCount = (it) => onItem(it)?.slots || 0

/** Each stored property rune with its status: active, dormant (no slot) or outranked (a higher copy applies). */
export function propStatus(it) {
  const k = kindOf(it)
  return (onItem(it)?.property || []).filter((r) => r.index !== null).map((r) => ({ name: r.name, i: r.index, def: runeDef(k, r.name), status: r.status, ...(r.by ? { by: r.by } : {}) }))
}
export const activeProps = (it) => propStatus(it).filter((x) => x.status === 'active')

/** The property runes the item comes with (a specific magic item's own, #896): `builtin`, so never moved or removed. */
export function builtInProps(it) {
  const k = kindOf(it)
  return (onItem(it)?.property || []).filter((r) => r.index === null && !r.blessed).map((r) => ({ name: r.name, i: null, builtin: true, def: runeDef(k, r.name), status: r.status }))
}

/** The blessed armament's rune (#925): a daily blessing beside the item's property runes, taking no slot. */
export function armamentProps(it) {
  const k = kindOf(it)
  return (onItem(it)?.property || []).filter((r) => r.blessed).map((r) => ({ name: r.name.replace(/ \(blessed\)$/, ''), i: null, def: runeDef(k, r.name), status: r.status, ...(r.by ? { by: r.by.replace(/ \(blessed\)$/, '') } : {}) }))
}

/** Whether an empty property-rune slot is offered. A specific magic item can't take property runes (GM Core p. 225), so not beside its own. */
export const offersPropSlot = (it) => !builtInProps(it).length

/** The fundamental rune value the item comes with itself (a specific magic item's or handwraps' own, #902): built in, not etched. */
export function builtInFund(it, slot) {
  const own = onItem(it)?.own || {}
  const k = kindOf(it)
  return (slot === 'pot' ? own.potency : slot === 'reinf' ? own.reinforcing : k === 'armor' ? own.resilient : own.striking) || 0
}

/** Whether the fundamental rune on the tile is only the item's own (#902): part of it, so never moved or removed. */
export const isBuiltInFund = (it, slot) => !!it.runes[slot] && it.runes[slot] === builtInFund(it, slot)
export const statusNote = (x) => (x.status === 'dormant' ? 'Dormant: no property-rune slot' : x.status === 'outranked' ? (x.by === x.name ? 'Not counted: a second copy of the same rune' : `Not counted: ${x.by} applies`) : '')

/** Why a property rune can't go on this item ('' when it can). */
export function usageWhy(it, r) {
  const entry = itemInfo(it.id)?.entry
  return entry && r.entry ? usageProblem(entry, r.entry) : ''
}

/** Shield numbers with the reinforcing rune. */
export function shieldStats(g) {
  const numbers = view.value?.shield(g.uid) || { hardness: g.hardness, maxHp: g.maxHp, bt: g.bt }
  return { ...numbers, rune: RUNES.shield.reinf[g.runes?.reinf || 0] || null }
}

/** An item's value and level with its runes (the engine's itemValue): { cp, level, lines: [{ label, cp, lvl }] } for one. */
export const valueWithRunes = (it) => view.value?.valueOf(it.uid) || itemValue(itemInfo(it.id)?.entry, { material: it.material })
