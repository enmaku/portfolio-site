// PROTOTYPE, THROWAWAY (#673 rune editing). UI state and actions for the rune dialogs. Each action is one undo entry.
// Costs follow the rune research (#672): etching or buying costs the rune's price, upgrading the price difference,
// transferring or swapping 10% of the rune's price (the higher of a swapped pair), free out of a runestone. Days are shown,
// not tracked. Toy prices.
import { reactive } from 'vue'
import { state, commit, shown } from '../editor-prototype/store.js'
import { RUNES, ITEM_BY_NAME, money } from '../gear-prototype/gearData.js'
import { gs, makeItem, pay, coinsCp } from '../gear-prototype/gear.js'
import { kindOf, runeDef, baseName, slotCount, usageWhy, shieldStats } from './runeRules.js'

// variant: ?runes=A|B|C. pick: the slot picker ({ uid, slot, idx, stage }). transfer: A's transfer dialog. order: C's staged work.
export const rs = reactive({ variant: 'A', pick: null, transfer: null, order: [], bench: null })

export const HOW = [{ label: 'Buy', value: 'buy' }, { label: 'Craft', value: 'craft' }, { label: 'Free', value: 'free' }]
export const HOW_TIP = {
  buy: 'Pay the price; someone else etches it.',
  craft: 'Pay the price and etch it yourself: Craft, magical crafting and the formula. At least 4 days.',
  free: 'Found, given or already paid for. No coins.',
}
// The toy wizard has no Magical Crafting: Craft is allowed with a warning (warn and allow, #659).
export const canCraftMagic = () => false

export const items = () => state.gear
export const find = (uid) => state.gear.find((g) => g.uid === uid)
export const priceOf = (k, slot, v) => (slot === 'props' ? runeDef(k, v)?.price || 0 : RUNES[k]?.[slot]?.[v]?.price || 0)
export const levelOf = (k, slot, v) => (slot === 'props' ? runeDef(k, v)?.lvl || 0 : RUNES[k]?.[slot]?.[v]?.lvl || 0)
export const runeName = (k, slot, v) => (slot === 'props' ? v : RUNES[k]?.[slot]?.[v]?.name || '')
export const fee = (k, slot, v) => Math.round(priceOf(k, slot, v) / 10)
const ensure = (it) => { it.runes = it.runes || { pot: 0, str: 0, props: [] }; if (it.runes.reinf == null) it.runes.reinf = 0; return it.runes }

/** What etching value into slot costs: the full price, or the difference when it upgrades the rune already there. */
export function etchCost(it, slot, value, idx) {
  const k = kindOf(it); const r = ensure(it)
  const now = slot === 'props' ? (idx != null ? r.props[idx] : null) : r[slot]
  const p = priceOf(k, slot, value)
  if (!now) return { cp: p, upgrade: false }
  const sameLine = slot !== 'props' || (runeDef(k, value)?.base || baseName(value)) === (runeDef(k, now)?.base || baseName(now))
  const before = priceOf(k, slot, now)
  return sameLine && p > before ? { cp: p - before, upgrade: true, from: runeName(k, slot, now) } : { cp: p, upgrade: false, replaces: runeName(k, slot, now) }
}

export function etch(it, slot, value, how = 'buy', idx = null) {
  const k = kindOf(it); const r = ensure(it)
  const c = etchCost(it, slot, value, idx)
  const verb = c.upgrade ? 'Upgraded' : how === 'free' ? 'Added' : how === 'craft' ? 'Etched' : 'Bought and etched'
  const label = `${verb} ${runeName(k, slot, value)} on ${shown(it)}${how !== 'free' && c.cp ? ` (${money(c.cp)})` : ''}`
  commit(label)
  if (how !== 'free' && c.cp) pay(c.cp, label)
  const before = k === 'shield' ? shieldStats(it).maxHp : 0
  if (slot === 'props') { if (idx == null) r.props.push(value); else r.props[idx] = value }
  else r[slot] = value
  if (k === 'shield') it.hp += shieldStats(it).maxHp - before
  return label
}

export function removeRune(it, slot, idx = null) {
  const k = kindOf(it); const r = ensure(it)
  const name = slot === 'props' ? r.props[idx] : runeName(k, slot, r[slot])
  commit(`Removed ${name} from ${shown(it)}`)
  const before = k === 'shield' ? shieldStats(it).maxHp : 0
  if (slot === 'props') r.props.splice(idx, 1)
  else r[slot] = 0
  if (k === 'shield') it.hp = Math.max(1, it.hp - (before - shieldStats(it).maxHp))
}

/** Reorder property runes: the first N are active. */
export function moveProp(it, from, to) {
  const r = ensure(it); if (from === to || to < 0 || to >= r.props.length) return
  commit(`Reordered the runes on ${shown(it)}`)
  const [x] = r.props.splice(from, 1); r.props.splice(to, 0, x)
}
/** Make a dormant rune active by swapping it with an active one. */
export function swapProps(it, a, b) {
  const r = ensure(it)
  commit(`${r.props[a]} active instead of ${r.props[b]} on ${shown(it)}`)
  ;[r.props[a], r.props[b]] = [r.props[b], r.props[a]]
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
  const label = back && !stone ? `Swapped ${runeName(k, slot, value)} (${shown(from)}) with ${runeName(k, slot, back)} (${shown(to)})${cost ? ` (${money(cost)})` : ''}`
    : `Moved ${runeName(k, slot, value)} from ${shown(from)} to ${shown(to)}${cost ? ` (${money(cost)})` : ''}`
  commit(label)
  if (cost) pay(cost, label)
  if (slot === 'props') { if (swapIdx != null) rt.props[swapIdx] = value; else rt.props.push(value) }
  else rt[slot] = value
  if (stone) { state.gear.splice(state.gear.indexOf(from), 1); return label }
  if (slot === 'props') { if (back && swapIdx != null) rf.props[idx] = back; else rf.props.splice(idx, 1) }
  else rf[slot] = back && !stone ? back : 0
  return label
}

/** Move a rune off an item into a new runestone (3 gp stone plus the transfer fee unless free). */
export function toStone(it, slot, idx, { free = false } = {}) {
  const k = kindOf(it); const r = ensure(it)
  const value = slot === 'props' ? r.props[idx] : r[slot]
  const cost = free ? 0 : 300 + fee(k, slot, value)
  const label = `Moved ${runeName(k, slot, value)} from ${shown(it)} into a runestone${cost ? ` (${money(cost)})` : ''}`
  commit(label)
  if (cost) pay(cost, label)
  if (slot === 'props') r.props.splice(idx, 1); else r[slot] = 0
  const s = makeItem(ITEM_BY_NAME.Runestone.id, { in: it.in === 'stash' ? 'stash' : null })
  s.name = `Runestone (${runeName(k, slot, value)})`; s.stone = { k, slot, value }
  state.gear.push(s)
  return label
}

/** Pick list for one slot. Ineligible entries carry `why` and are hidden by the picker until "Show ineligible". */
export function choices(it, slot, idx, how) {
  const k = kindOf(it); const r = ensure(it)
  const src = slot === 'props' ? RUNES[k].props.map((x) => ({ ...x, value: x.name })) : RUNES[k][slot].map((x, i) => (x ? { ...x, value: i } : null)).filter(Boolean)
  const current = slot === 'props' ? (idx != null ? r.props[idx] : null) : r[slot]
  return src.map((x) => {
    let why = ''
    const cost = etchCost(it, slot, x.value, idx).cp
    if (x.value === current) why = 'On it now'
    else if (x.lvl > state.level) why = `Rune ${x.lvl}, above your level`
    else if (x.rarity && x.rarity !== 'common') why = 'Uncommon: needs access'
    else if (slot === 'props' && !x.energy && r.props.some((p, i) => i !== idx && baseName(p) === x.name)) why = 'Already on this item: a second copy would not count'
    else if (slot === 'props') why = usageWhy(it, x)
    if (!why && slot !== 'props' && current && x.value < current) why = 'Lower than the rune on it'
    if (!why && how !== 'free' && cost > coinsCp()) why = `Costs ${money(cost)}; you have ${money(coinsCp())}`
    return { ...x, cost, why }
  })
}

export const slotsText = (it) => {
  const n = slotCount(it, state)
  return state.abp ? `${n} property-rune slot${n === 1 ? '' : 's'} from automatic bonus progression` : `${n} property-rune slot${n === 1 ? '' : 's'} from the potency rune`
}
export const openRunes = (it) => { gs.runes = it.uid }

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
