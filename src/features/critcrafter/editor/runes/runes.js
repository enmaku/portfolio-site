// (#673 rune editing). UI state and actions for the rune dialogs. Each action is one undo entry.
// Costs follow the rune research (#672): etching or buying costs the rune's price, upgrading the price difference,
// transferring or swapping 10% of the rune's price (the higher of a swapped pair), free out of a runestone. Days are shown,
// not tracked. Buying, removing and swapping on one item are engine actions; moving a rune to another item is #736's.
import { reactive } from 'vue'
import { state, apply, commitGear, shown } from '../store/index.js'
import { view } from '../store/session.js'
import { money } from '../gear/gearData.js'
import { RUNES, engineSlot } from './runeData.js'
import { itemNamed } from '../gear/catalog.js'
import { makeItem, pay, coinsCp } from '../gear/gear.js'
import { kindOf, runeDef, baseName, energyOf, slotCount } from './runeRules.js'

// pick: the slot picker ({ uid, slot, idx }). transfer: the transfer dialog ({ uid, slot, idx }).
export const rs = reactive({ pick: null, transfer: null })

// Two ways to add a rune (owner): buy it (pay the price) or give it for free (found, gifted, or crafted by the players,
// who do their own gold accounting). No Craft option.

export const find = (uid) => state.gear.find((g) => g.uid === uid)
export const priceOf = (k, slot, v) => (slot === 'props' ? runeDef(k, v)?.price || 0 : RUNES[k]?.[slot]?.[v]?.price || 0)
export const runeName = (k, slot, v) => (slot === 'props' ? v : RUNES[k]?.[slot]?.[v]?.name || '')
export const fee = (k, slot, v) => Math.round(priceOf(k, slot, v) / 10)
const ensure = (it) => { it.runes = it.runes || { pot: 0, str: 0, props: [] }; if (it.runes.reinf == null) it.runes.reinf = 0; return it.runes }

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

/** Items a rune can move to: same kind, carried or not, plus runestones holding nothing of the other kind. */
export function targetsFor(it) {
  const k = kindOf(it) === 'stone' ? it.stone?.k : kindOf(it)
  return state.gear.filter((g) => g !== it && !g.unsupported && kindOf(g) === k)
}

/** Transfer (or swap) a rune from one item to another. Like for like: a fundamental onto the same fundamental slot, a property
 * rune into the property list. A rune coming out of a runestone is free and the stone is gone. */
export function transfer(from, slot, idx, to, { swapIdx = null, free = false } = {}) {
  const stone = kindOf(from) === 'stone'
  const k = stone ? from.stone.k : kindOf(from)
  const rf = stone ? null : ensure(from); const rt = ensure(to)
  const value = stone ? from.stone.value : slot === 'props' ? rf.props[idx] : rf[slot]
  const back = slot === 'props' ? (swapIdx != null ? rt.props[swapIdx] : null) : rt[slot] || null
  const cost = stone || free ? 0 : Math.max(fee(k, slot, value), back ? fee(k, slot, back) : 0)
  if (cost > coinsCp()) return ''
  const label = back && !stone ? `Swapped ${runeName(k, slot, value)} (${shown(from)}) with ${runeName(k, slot, back)} (${shown(to)})${cost ? ` (${money(cost)})` : ''}`
    : `Moved ${runeName(k, slot, value)} from ${shown(from)} to ${shown(to)}${cost ? ` (${money(cost)})` : ''}`
  commitGear(label, () => {
    if (cost) pay(cost)
    if (slot === 'props') { if (swapIdx != null) rt.props[swapIdx] = value; else rt.props.push(value) }
    else rt[slot] = value
    if (stone) { state.gear.splice(state.gear.indexOf(from), 1); return }
    if (slot === 'props') { if (back && swapIdx != null) rf.props[idx] = back; else rf.props.splice(idx, 1) }
    else rf[slot] = back || 0
  })
  return label
}

/** Move a rune off an item into a new runestone (3 gp stone plus the transfer fee unless free). */
export function toStone(it, slot, idx, { free = false } = {}) {
  const k = kindOf(it); const r = ensure(it)
  const value = slot === 'props' ? r.props[idx] : r[slot]
  const cost = free ? 0 : 300 + fee(k, slot, value)
  if (cost > coinsCp()) return ''
  const label = `Moved ${runeName(k, slot, value)} from ${shown(it)} into a runestone${cost ? ` (${money(cost)})` : ''}`
  commitGear(label, () => {
    if (cost) pay(cost)
    if (slot === 'props') r.props.splice(idx, 1); else r[slot] = 0
    const s = makeItem(itemNamed('Runestone').id, { in: it.in === 'stash' ? 'stash' : null })
    s.name = `Runestone (${runeName(k, slot, value)})`; s.stone = { k, slot, value }
    state.gear.push(s)
  })
  return label
}

/** Pick list for one slot, with every reason a rune would be refused (the engine's), each with the part of the row it strikes;
 * `why` joins them for the caption. "On it now" is not a refusal: `current` marks the rune already in the slot. */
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
    rows.set(value, { name: def.name, lvl: c.lvl, price: c.price, rarity: c.rarity, usage: def.usage, energy: def.energy, get fx() { return def.fx }, value, cost: c.cost, current: c.current, whys, struck: Object.fromEntries(whys.map((w) => [w.k, true])), why: whys.map((w) => w.text).join(' · ') })
  }
  return [...rows.values()]
}

export const slotsText = (it) => {
  const n = slotCount(it)
  return state.abp ? `${n} property-rune slot${n === 1 ? '' : 's'} from automatic bonus progression` : `${n} property-rune slot${n === 1 ? '' : 's'} from the potency rune`
}

/** One line on what a fundamental rune does. */
export function fundFx(k, slot, v) {
  const r = RUNES[k]?.[slot]?.[v]; if (!r) return ''
  if (k === 'shield') return `Hardness +${r.hard}, HP +${r.hp} (up to ${r.maxHard} and ${r.maxHp})`
  if (slot === 'pot') return `+${v} item bonus to ${k === 'weapon' ? 'attack' : 'AC'} · ${v} property-rune slot${v > 1 ? 's' : ''}`
  return k === 'weapon' ? `${r.dice} weapon damage dice` : `+${r.save} item bonus to saves`
}
/** Is there a higher rung for this rune (an upgrade)? */
export function hasUpgrade(k, slot, v) {
  if (slot !== 'props') return !!RUNES[k]?.[slot]?.[(v || 0) + 1]
  return RUNES[k].props.some((x) => x.base === baseName(v))
}
