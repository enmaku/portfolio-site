// (#673 rune editing). UI state and actions for the rune dialogs. Each action is one undo entry, and an engine action:
// what it costs and what refuses it are the engine's (engine/gear/etching.js, transfer.js).
import { reactive } from 'vue'
import { state, apply } from '../store/index.js'
import { view } from '../store/session.js'
import { money } from '../gear/gearData.js'
import { RUNES, engineSlot } from './runeData.js'
import { coinsCp } from '../gear/gear.js'
import { kindOf, runeDef, baseName, energyOf, slotCount, isBuiltInFund, fundName } from './runeRules.js'

// pick: the slot picker ({ uid, slot, idx }). transfer: the transfer dialog ({ uid, slot, idx }).
export const rs = reactive({ pick: null, transfer: null })

// Two ways to add a rune (owner): buy it (pay the price) or give it for free (found, gifted, or crafted by the players,
// who do their own gold accounting). No Craft option.

export const find = (uid) => state.gear.find((g) => g.uid === uid)
export const priceOf = (k, slot, v) => (slot === 'props' ? runeDef(k, v)?.price || 0 : RUNES[k]?.[slot]?.[v]?.price || 0)
export const runeName = (k, slot, v) => (slot === 'props' ? v : fundName(k, slot, v))

/** What the engine calls a slot's value: a number, or a property rune's entry id and damage type. */
function asValue(it, slot, value) {
  const k = kindOf(it)
  if (slot !== 'props') return { slot: engineSlot(k, slot), value }
  const damageType = energyOf(value)
  return { slot: 'property', value: runeDef(k, value)?.id, ...(damageType ? { selections: { damageType } } : {}) }
}
const indexOf = (idx) => (idx == null ? {} : { index: idx })

export function etch(it, slot, value, how = 'buy', idx = null) {
  const done = apply({ type: 'etchRune', uid: it.uid, ...asValue(it, slot, value), ...indexOf(idx), free: how === 'free' })
  return done.changed ? done.label : ''
}

export function removeRune(it, slot, idx = null) {
  apply({ type: 'removeRune', uid: it.uid, slot: engineSlot(kindOf(it), slot), ...indexOf(idx) })
}

/** Make a dormant rune active by swapping it with an active one. */
export function swapProps(it, a, b) {
  apply({ type: 'swapRunes', uid: it.uid, a, b })
}

/** The engine's action for the rune in one place of an item (`idx`: of a property rune). */
const transferOf = (from, slot, idx) => ({ uid: from.uid, slot: engineSlot(kindOf(from), slot), ...indexOf(idx) })

/** What the Move dialog says a target holds: its rune (a swap), its own built-in rune (replaced), or nothing. */
export function transferWhat(r, slot) {
  if (slot === 'props') return r.used < r.slots ? `Goes into a free slot (${r.used} of ${r.slots} used)` : `No free slot (${r.used} of ${r.slots} used): it would be dormant, or swap it`
  return r.back ? `Swaps with its ${r.back}` : r.builtin ? `Replaces its built-in ${r.builtin}` : 'Its slot is empty'
}

/** What moving it into a new runestone would cost: { cp, fee } in copper. */
export const stonePlan = (from, slot, idx, { free = false } = {}) => view.value?.transferPlan({ ...transferOf(from, slot, idx), free })
/** Every item it could move to, with its cost and why not. `swaps`: by item uid, the property rune asked for in return. */
export const targets = (from, slot, idx, options) => view.value?.runeTargets(from.uid, engineSlot(kindOf(from), slot), idx ?? undefined, options) || []

function move(action) {
  const done = apply({ type: 'transferRune', ...action })
  return done.changed ? done.label : ''
}
/** Transfer (or swap) a rune from an item or a runestone to another item. */
export const transfer = (from, slot, idx, to, { swapIdx = null, free = false } = {}) => move({ ...transferOf(from, slot, idx), to: to.uid, swap: swapIdx, free })
/** Move a rune off an item into a new runestone. */
export const toStone = (from, slot, idx, { free = false } = {}) => move({ ...transferOf(from, slot, idx), to: null, free })

/** Pick list for one slot, with every reason a rune would be refused (the engine's), each with the part of the row it strikes;
 * `why` joins them. `caption` is the row's second line: a fundamental rune's bonus and any reasons, or a property rune's
 * reasons, else what it does. "On it now" is not a refusal: `current` marks the rune already in the slot. */
export function choices(it, slot, idx, how) {
  const k = kindOf(it)
  const found = view.value?.runeChoices(it.uid, engineSlot(k, slot), idx ?? undefined, how === 'free') || []
  const rows = new Map()
  for (const c of found) {
    // Energy-resistant is one row: the damage type is asked for after.
    const value = slot === 'props' ? RUNES[k].props.find((x) => x.id === c.id).name : c.value
    const was = rows.get(value)
    if (was) { was.current ||= c.current; continue }
    const def = slot === 'props' ? runeDef(k, value) : RUNES[k][slot][value]
    const whys = c.whys.map((w) => (w.k === 'cost' ? { k: 'cost', text: `Costs ${money(w.cp)}; you have ${money(coinsCp())}` } : w))
    rows.set(value, { name: def.name, lvl: c.lvl, price: c.price, rarity: c.rarity, usage: def.usage, energy: def.energy, get fx() { return def.fx }, value, cost: c.cost, current: c.current, whys, struck: Object.fromEntries(whys.map((w) => [w.k, true])), why: whys.map((w) => w.text).join(' · '), get caption() { return slot === 'props' ? this.why || def.fx || '' : [fundFx(k, slot, value), this.why].filter(Boolean).join(' · ') } })
  }
  return [...rows.values()]
}

export const slotsText = (it) => {
  const n = slotCount(it)
  return state.abp ? `${n} property-rune slot${n === 1 ? '' : 's'} from automatic bonus progression` : `${n} property-rune slot${n === 1 ? '' : 's'} from the potency rune`
}

/** One line on what a fundamental rune does. */
export function fundFx(k, slot, v) {
  if (slot === 'pot') return v ? `+${v} item bonus to ${k === 'weapon' ? 'attack' : 'AC'} · ${v} property-rune slot${v > 1 ? 's' : ''}` : ''
  const r = RUNES[k]?.[slot]?.[v]; if (!r) return ''
  if (k === 'shield') return `Hardness +${r.hard}, HP +${r.hp} (up to ${r.maxHard} and ${r.maxHp})`
  return k === 'weapon' ? `${r.dice} weapon damage dice` : `+${r.save} item bonus to saves`
}
/** Is there a higher rung for this rune (an upgrade)? */
export function hasUpgrade(k, slot, v) {
  if (slot !== 'props') return !!RUNES[k]?.[slot]?.[(v || 0) + 1]
  return RUNES[k].props.some((x) => x.base === baseName(v))
}

/** What a filled fundamental-rune tile's menu offers. A rune the item comes with is built in (#902): it can be upgraded, never moved or removed. */
export function fundActions(it, slot) {
  const value = it.runes[slot] || 0
  if (!value) return { upgrade: false, move: false, remove: false }
  const builtin = isBuiltInFund(it, slot)
  return { upgrade: hasUpgrade(kindOf(it), slot, value), move: !builtin, remove: !builtin }
}
