// PROTOTYPE, THROWAWAY (#668 gear and inventory). The inventory model on the toy store: items, containers, coins, Bulk,
// investment, runes, automatic bonus progression, and staves and wands as spellcasting sources. Toy rules, in memory.
// The inventory is build data (it is in the export); held / worn / raised and charges spent are table state (#661), but the
// prototype keeps them on the item for simplicity.
import { reactive, computed, watch } from 'vue'
import { state, commit, engine, hooks, isWeapon, isHeldItem, notCarried } from '../editor-prototype/store.js'
import { sp } from '../editor-prototype/spells.js'
import { ITEM, ITEM_BY_NAME, RUNES, L, money } from './gearData.js'

// UI state for the gear prototype.
export const gs = reactive({
  // flash and otherOpen: jumping from the Gear tab to an item's tab (#668)
  flash: null, otherOpen: { Weapons: false, Defense: false }, drag: null, over: null, variant: 'A', picker: null, detail: null, runePick: null, shop: [], staffMode: 'auto', log: [] })

let seq = 0
const uid = () => 'g' + ++seq
export const cat = (it) => ITEM[it.id] || {}

// Build one inventory entry from a catalogue entry. Fields the Weapons and Defense tabs already read (on, grip, ac, ...)
// are filled in here so they keep working.
export function makeItem(id, extra = {}) {
  const c = ITEM[id]
  const it = { uid: uid(), id, name: c.name, kind: c.kind || 'item', qty: 1, in: null, on: false, invested: false, worn: false, runes: { pot: 0, str: 0, props: [] }, ...extra }
  if (c.weapon) { it.grip = extra.grip ?? c.weapon.hands; it.versatile = !!c.weapon.versatileGrip }
  if (c.armor) { it.ac = c.armor.ac; it.trained = c.armor.cat === 'unarmored' }
  if (c.shield) Object.assign(it, { ac: c.shield.ac, hardness: c.shield.hardness, hp: c.shield.hp, maxHp: c.shield.hp, bt: c.shield.bt, buckler: !!c.shield.buckler, raised: false })
  return it
}
const byName = (n, extra) => makeItem(ITEM_BY_NAME[n].id, extra)

// The toy wizard's starting inventory. Imported: marked imported, plus an out-of-boundary item kept as an Unsupported entry.
export function starterInventory(preset) {
  if (preset === 'new') return { items: [byName("Explorer's clothing", { on: true })], money: { pp: 0, gp: 15, sp: 0, cp: 0 } }
  const imp = preset === 'import'
  const bp = byName('Backpack', { worn: true, imported: imp })
  const pouch = byName('Belt pouch', { worn: true, imported: imp })
  const items = [
    byName('Staff', { on: true, grip: 2, imported: imp, runes: { pot: 1, str: 0, props: [] } }),
    byName('Dagger', { imported: imp }),
    byName('Light crossbow', { imported: imp }),
    byName("Explorer's clothing", { on: true, imported: imp }),
    byName('Leather armor', { imported: imp, in: bp.uid }),
    byName('Steel shield', { imported: imp }),
    byName('Buckler', { imported: imp }),
    bp, pouch,
    byName('Spellbook (blank)', { imported: imp, in: bp.uid }),
    byName('Bedroll', { imported: imp, in: bp.uid }),
    byName('Rations (1 week)', { imported: imp, in: bp.uid }),
    byName('Rope (50 ft)', { imported: imp, in: bp.uid }),
    byName('Torch', { qty: 5, imported: imp, in: bp.uid }),
    byName('Writing set', { imported: imp, in: bp.uid }),
    byName('Minor healing potion', { qty: 2, imported: imp, in: pouch.uid }),
    byName('Scroll of Mirror Image', { imported: imp, in: pouch.uid }),
    byName('Hat of the magi', { worn: true, invested: true, imported: imp }),
    byName('Wand of Magic Missile (rank 1)', { imported: imp }),
    byName('Tent (pup)', { in: 'stash', imported: imp }),
  ]
  if (imp) items.push({ uid: uid(), id: null, name: 'Gunpowder horn (Guns & Gears)', kind: 'item', qty: 1, in: bp.uid, unsupported: 'Gunpowder horn (Guns & Gears)', imported: true, bulkRaw: L, runes: { pot: 0, str: 0, props: [] } })
  return { items, money: imp ? { pp: 0, gp: 84, sp: 9, cp: 7 } : { pp: 0, gp: 31, sp: 4, cp: 0 } }
}

/* ---------- coins ---------- */
export const coinsCp = () => { const m = state.money; return m.pp * 1000 + m.gp * 100 + m.sp * 10 + m.cp }
export const coinCount = () => { const m = state.money; return m.pp + m.gp + m.sp + m.cp }
function setCp(total) { if (total < 0) { state.money = { pp: 0, gp: Math.ceil(total / 100), sp: 0, cp: 0 }; return } const pp = Math.min(state.money.pp, Math.floor(total / 1000)); let r = total - pp * 1000; const g = Math.floor(r / 100); r -= g * 100; const s = Math.floor(r / 10); state.money = { pp, gp: g, sp: s, cp: r - s * 10 } }
export const canAfford = (cp) => coinsCp() >= cp
function pay(cp, what) { setCp(coinsCp() - cp); gs.log.unshift({ what, cp: -cp }) }
function earn(cp, what) { setCp(coinsCp() + cp); gs.log.unshift({ what, cp }) }
export function setCoins(m) { commit('Coins changed'); state.money = { pp: +m.pp || 0, gp: +m.gp || 0, sp: +m.sp || 0, cp: +m.cp || 0 } }

/* ---------- Bulk ---------- */
const unitBulk = (it) => (it.id ? cat(it).bulk : it.bulkRaw ?? 0)
export const containers = () => state.gear.filter((g) => cat(g).container)
export const contents = (c) => state.gear.filter((g) => g.in === c.uid)
export const loose = () => state.gear.filter((g) => !g.in)
export const stash = () => state.gear.filter((g) => g.in === 'stash')
// Bulk in tenths, so light items add up exactly; 10 light items = 1 Bulk, and leftover light items are dropped at the end.
const tenths = (b) => Math.round(b * 10)
function ownTenths(it) {
  const u = unitBulk(it)
  // Stacks of light consumables: every 10 count as 1 Bulk... the per-item total is enough for the toy.
  return tenths(u) * it.qty
}
function rollup(t) { return Math.floor(t / 10) * 10 + (t % 10 >= 10 ? 10 : 0) }
// Bulk an item adds to the carrier, contents included (a worn backpack ignores the first 2 Bulk; extradimensional ignores all).
export function carriedTenths(it) {
  let t = ownTenths(it)
  const c = cat(it).container
  if (c) {
    const inner = contents(it).reduce((n, x) => n + carriedTenths(x), 0)
    if (c.extradimensional) return t
    t += it.worn && c.wornIgnores ? Math.max(0, inner - c.wornIgnores * 10) : inner
  }
  return t
}
export const containerLoad = (c) => contents(c).reduce((n, x) => n + carriedTenths(x), 0) / 10
export const bulk = computed(() => {
  const items = loose().reduce((n, x) => n + carriedTenths(x), 0)
  const coins = Math.floor(coinCount() / 1000) * 10
  const t = items + coins
  const str = engine.value.mods.Str
  return { total: t / 10, coins: coins / 10, enc: 5 + str, max: 10 + str, str }
})
export const encumbered = computed(() => Math.floor(bulk.value.total) > bulk.value.enc) // leftover light items round down
export const overMax = computed(() => Math.floor(bulk.value.total) > bulk.value.max)
export const bulkOf = (it) => carriedTenths(it) / 10
void rollup

/* ---------- investment ---------- */
export const INVEST_LIMIT = 10
export const investable = (it) => !!cat(it).invested
export const investedCount = () => state.gear.filter((g) => g.invested).length

/* ---------- runes ---------- */
export const runeKind = (it) => (cat(it).weapon ? 'weapon' : cat(it).armor ? 'armor' : null)
export const propSlots = (it) => (state.abp ? abpSlots(it) : it.runes.pot)
function abpSlots(it) { const k = runeKind(it); const L = state.level; return k === 'weapon' ? (L >= 16 ? 3 : L >= 10 ? 2 : L >= 2 ? 1 : 0) : (L >= 18 ? 3 : L >= 11 ? 2 : L >= 5 ? 1 : 0) }
export function runeLabel(it) {
  const k = runeKind(it); if (!k) return ''
  const r = it.runes; const parts = []
  if (!state.abp) { if (r.pot) parts.push('+' + r.pot); if (r.str) parts.push(RUNES[k].str[r.str].name.replace('Resilient', 'resilient').replace('Striking', 'striking')) }
  parts.push(...r.props)
  return parts.join(' ')
}
export const fullName = (it) => (runeLabel(it) ? `${runeLabel(it)} ${it.name.toLowerCase()}` : it.name)
export function setRune(it, slot, value, { buy = false, idx } = {}) {
  const k = runeKind(it)
  const label = slot === 'props' ? (value ? `${value} rune on ${it.name}` : `Rune removed from ${it.name}`) : `${it.name}: ${value ? RUNES[k][slot][value].name : 'no ' + (slot === 'pot' ? 'potency' : RUNES.weapon.str[1] && k === 'weapon' ? 'striking' : 'resilient') + ' rune'}`
  commit(label)
  if (buy) { const p = slot === 'props' ? RUNES[k].props.find((x) => x.name === value)?.price : RUNES[k][slot][value]?.price; if (p) pay(p, label) }
  if (slot === 'props') { if (idx == null) it.runes.props.push(value); else if (value) it.runes.props[idx] = value; else it.runes.props.splice(idx, 1) }
  else it.runes[slot] = value
}

/* ---------- actions (each one undo entry) ---------- */
export function addItem(id, { qty = 1, buy = false, into = null } = {}) {
  const c = ITEM[id]
  const label = `${buy ? 'Bought' : 'Added'} ${qty > 1 ? qty + ' × ' : ''}${c.name}`
  commit(label)
  const same = c.stack && state.gear.find((g) => g.id === id && g.in === into)
  if (same) same.qty += qty
  else state.gear.push(makeItem(id, { qty, in: into }))
  if (buy) pay(c.price * qty, label)
  state.notice = label
}
// Take B: pay for the whole cart at once, one undo entry.
export function checkout() {
  if (!gs.shop.length) return
  const total = gs.shop.reduce((n, x) => n + x.price * x.qty, 0)
  const label = `Bought ${gs.shop.length} item${gs.shop.length > 1 ? 's' : ''} for ${money(total)}`
  commit(label)
  for (const x of gs.shop) { const c = ITEM[x.id]; const same = c.stack && state.gear.find((g) => g.id === x.id && g.in === x.into); if (same) same.qty += x.qty; else state.gear.push(makeItem(x.id, { qty: x.qty, in: x.into })) }
  pay(total, label)
  gs.shop = []
  state.notice = label
}
export function removeItem(it) {
  commit(`Removed ${it.name}`)
  for (const x of contents(it)) x.in = it.in && it.in !== it.uid ? it.in : null
  state.gear.splice(state.gear.indexOf(it), 1)
  if (gs.detail === it.uid) gs.detail = null
}
export function sellItem(it, n = it.qty) {
  const price = Math.floor((cat(it).price || 0) / 2) * n
  commit(`Sold ${n > 1 ? n + ' × ' : ''}${it.name}`)
  earn(price, `Sold ${it.name}`)
  if (n >= it.qty) { for (const x of contents(it)) x.in = null; state.gear.splice(state.gear.indexOf(it), 1); if (gs.detail === it.uid) gs.detail = null } else it.qty -= n
}
export function setQty(it, q) { q = Math.max(1, q | 0); if (q === it.qty) return; commit(`${it.name} × ${q}`); it.qty = q }
export function moveItem(it, dest) {
  if (dest === it.uid) return
  commit(`Moved ${it.name} to ${destName(dest)}`)
  it.in = dest
  if (dest === 'stash') { it.on = false; it.raised = false; it.worn = false; it.invested = false }
}
export const destName = (d) => (d == null ? 'carried' : d === 'stash' ? 'Not carried' : state.gear.find((g) => g.uid === d)?.name || '?')
export function toggleInvest(it) { commit(`${it.invested ? 'Uninvested' : 'Invested'} ${it.name}`); it.invested = !it.invested; if (it.invested) { it.worn = true; if (it.in === 'stash') it.in = null } }
export function toggleWorn(it) { commit(`${it.worn ? 'Took off' : 'Put on'} ${it.name}`); it.worn = !it.worn; if (!it.worn) it.invested = false; if (it.worn && it.in) it.in = null }
export function setAbp(v) { commit(v ? 'Automatic bonus progression on' : 'Automatic bonus progression off'); state.abp = v }
export function reorder() {}

/* ---------- staves and wands as spellcasting sources ---------- */
// auto: a staff or wand in the inventory makes its own source on the Spells tab, which goes when the item goes.
// manual: the item offers "Add as spellcasting source"; the source then behaves like any user-added one.
export const isCaster = (it) => !!(cat(it).staff || cat(it).wand)
export const sourceOf = (it) => sp.casters.find((c) => c.fromItem === it.uid)
export function makeSource(it) {
  const c = cat(it); const d = c.staff || c.wand
  sp.casters.push({ key: 'item-' + it.uid, name: it.name, type: 'item', kind: c.staff ? 'staff' : 'wand', tradition: d.tradition, abil: 'Int', fromItem: it.uid, custom: gs.staffMode === 'manual', adj: {}, slots: {},
    charges: c.staff ? 3 : 1, spells: d.spells.map((x) => ({ ...x })), table: { label: 'From the item', cite: `${it.name} (item)` } })
}
watch(() => [gs.staffMode, state.gear.map((g) => g.uid).join(), state.gear.filter((g) => !notCarried(g)).map((g) => g.uid).join()], () => {
  for (const c of [...sp.casters]) {
    if (!c.fromItem) continue
    const it = state.gear.find((g) => g.uid === c.fromItem)
    if (gs.staffMode === 'auto') { c.custom = false; if (!it) sp.casters.splice(sp.casters.indexOf(c), 1) }
    else { c.custom = true; if (!it) { c.fromItem = null; c.name += ' (item gone)' } }
  }
  if (gs.staffMode === 'auto') for (const it of state.gear) if (isCaster(it) && !notCarried(it) && !sourceOf(it)) makeSource(it)
}, { immediate: false })

/* ---------- encumbered ---------- */
// Crossing the limit adds Encumbered (marked as from Bulk); going back under takes it away. It can still be removed by hand.
watch(encumbered, (on) => {
  const has = state.conds.self.some((c) => c.id === 'encumbered')
  if (on && !has) { state.conds.self = [...state.conds.self, { id: 'encumbered', auto: 'Bulk' }]; state.notice = `Encumbered: carrying ${Math.round(bulk.value.total * 10) / 10} Bulk, limit ${bulk.value.enc}` }
  if (!on && has) state.conds.self = state.conds.self.filter((c) => !(c.id === 'encumbered' && c.auto))
})

hooks.inventory = starterInventory

export { money }

/* ---------- where an item's state lives (#668 decision: Gear tab organizes, Weapons and Defense hold the toggles) ---------- */
// Worn gear that isn't armor: containers you wear, worn magic items. Listed under Defense > Other worn items.
export const isWearable = (it) => { const c = cat(it); return !c.armor && !c.shield && !!(c.container || c.cat === 'Worn items' || /worn/.test(c.usage || '')) }
// The tab (and whether it's under the "Other ..." expansion) that holds this item's toggles, or null. Not carried items have none.
export function homeOf(it) {
  if (notCarried(it) || it.unsupported) return null
  if (isWeapon(it)) return { tab: 'Weapons', other: false }
  if (isHeldItem(it)) return { tab: 'Weapons', other: true }
  if (it.kind === 'armor' || it.kind === 'shield') return { tab: 'Defense', other: false }
  if (isWearable(it)) return { tab: 'Defense', other: true }
  return null
}
// Switch to the item's tab, open its expansion if needed, scroll to it and flash it.
export function goTo(it) {
  const h = homeOf(it)
  if (!h) { gs.detail = it.uid; return }
  if (h.other) gs.otherOpen[h.tab] = true
  state.refTabReq = h.tab
  gs.flash = null
  setTimeout(() => {
    gs.flash = it.uid
    document.querySelector(`[data-gear-uid="${it.uid}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    setTimeout(() => { if (gs.flash === it.uid) gs.flash = null }, 1800)
  }, 380)
}

/* ---------- drag and drop on the Gear tab ---------- */
// dest: null (carried, loose), 'stash', or a container's uid. A container can't go inside itself or anything it holds.
export function dropInto(dest) {
  const it = state.gear.find((g) => g.uid === gs.drag)
  gs.drag = null; gs.over = null
  if (!it || (it.in ?? null) === dest) return
  for (let d = dest; d && d !== 'stash'; d = state.gear.find((g) => g.uid === d)?.in) if (d === it.uid) return
  moveItem(it, dest)
}
