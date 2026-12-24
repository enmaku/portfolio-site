// PROTOTYPE, THROWAWAY (#668 gear and inventory). The inventory model on the toy store: items, containers, coins, Bulk,
// investment, runes, automatic bonus progression, and staves and wands as spellcasting sources. Toy rules, in memory.
// The inventory is build data (it is in the export); held / worn / raised and charges spent are table state (#661), but the
// prototype keeps them on the item for simplicity.
import { reactive, computed, watch } from 'vue'
import { state, commit, engine, hooks, isWeapon, isHeldItem, notCarried, shown } from '../editor-prototype/store.js'
import { sp } from '../editor-prototype/spells.js'
import { ITEM, ITEM_BY_NAME, RUNES, L, money } from './gearData.js'
import { kindOf, slotCount, activeProps, itemValue } from '../runes-prototype/runeRules.js'

// UI state for the gear prototype.
export const gs = reactive({
  // flash and otherOpen: jumping from the Gear tab to an item's tab; attach: the item whose spells are being edited (#668)
  flash: null, otherOpen: { Weapons: false, Defense: false }, drag: null, over: null, attach: null, variant: 'A', picker: null, detail: null, runes: null, runePick: null, shop: [], log: [] })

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
    // #668: the imported character's dagger arrives with spells attached (as a save made with "Attach spells" would), so
    // the option being off can be checked: it still works as a wand.
    byName('Dagger', { imported: imp, ...(imp ? { magic: { kind: 'wand', tradition: 'arcane', spells: [{ n: 'Sure Strike', r: 1 }] } } : {}) }),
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
  // #673: Pathbuilder's export can say "2 × Dagger" on one row; it arrives as two daggers (light, so Bulk stays put).
  if (imp) items.push(byName('Dagger', { qty: 2, imported: true }))
  if (imp) items.push({ uid: uid(), id: null, name: 'Gunpowder horn (Guns & Gears)', kind: 'item', qty: 1, in: bp.uid, unsupported: 'Gunpowder horn (Guns & Gears)', imported: true, bulkRaw: L, runes: { pot: 0, str: 0, props: [] } })
  return { items: splitStacks(items), money: imp ? { pp: 0, gp: 84, sp: 9, cp: 7 } : { pp: 0, gp: 31, sp: 4, cp: 0 } }
}

/* ---------- coins ---------- */
export const coinsCp = () => { const m = state.money; return m.pp * 1000 + m.gp * 100 + m.sp * 10 + m.cp }
export const coinCount = () => { const m = state.money; return m.pp + m.gp + m.sp + m.cp }
function setCp(total) { if (total < 0) { state.money = { pp: 0, gp: Math.ceil(total / 100), sp: 0, cp: 0 }; return } const pp = Math.min(state.money.pp, Math.floor(total / 1000)); let r = total - pp * 1000; const g = Math.floor(r / 100); r -= g * 100; const s = Math.floor(r / 10); state.money = { pp, gp: g, sp: s, cp: r - s * 10 } }
export const canAfford = (cp) => coinsCp() >= cp
export function pay(cp, what) { setCp(coinsCp() - cp); gs.log.unshift({ what, cp: -cp }) }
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
  const coins = state.variants.weightlessCoins ? 0 : Math.floor(coinCount() / 1000) * 10 // #673 house rule: weightless coins
  const t = items + coins
  const str = engine.value.mods.Str
  return { total: t / 10, coins: coins / 10, enc: 5 + str, max: 10 + str, str }
})
// Leftover light items round down. #673 house rule: with no carrying limit, nothing is ever encumbered or over the maximum.
export const encumbered = computed(() => !state.variants.noBulkLimit && Math.floor(bulk.value.total) > bulk.value.enc)
export const overMax = computed(() => !state.variants.noBulkLimit && Math.floor(bulk.value.total) > bulk.value.max)
export const bulkOf = (it) => carriedTenths(it) / 10
void rollup

/* ---------- investment ---------- */
export const INVEST_LIMIT = 10
export const investable = (it) => !!cat(it).invested
export const investedCount = () => state.gear.filter((g) => g.invested).length

/* ---------- runes ---------- */
export const runeKind = (it) => (cat(it).weapon ? 'weapon' : cat(it).armor ? 'armor' : null)
export const propSlots = (it) => slotCount(it, state)
// #673: the name carries the fundamental runes (not under ABP) and the property runes that are etched and active.
export function runeLabel(it) {
  const k = kindOf(it); if (!k || k === 'stone') return ''
  const r = it.runes || {}; const parts = []
  if (k === 'shield') return r.reinf ? RUNES.shield.reinf[r.reinf].name.toLowerCase() : ''
  if (!state.abp) { if (r.pot) parts.push('+' + r.pot); if (r.str) parts.push(RUNES[k].str[r.str].name.toLowerCase()) }
  parts.push(...activeProps(it, state).map((x) => x.name.toLowerCase()))
  return parts.join(' ')
}
export { shown }
export const fullName = (it) => it.nick || (runeLabel(it) ? `${runeLabel(it).replace(/^./, (c) => c.toUpperCase())} ${it.name.toLowerCase()}` : it.name)
export function setRune(it, slot, value, { buy = false, idx } = {}) {
  const k = runeKind(it)
  const label = slot === 'props' ? (value ? `${value} rune on ${shown(it)}` : `Rune removed from ${shown(it)}`) : `${shown(it)}: ${value ? RUNES[k][slot][value].name : 'no ' + (slot === 'pot' ? 'potency' : RUNES.weapon.str[1] && k === 'weapon' ? 'striking' : 'resilient') + ' rune'}`
  commit(label)
  if (buy) { const p = slot === 'props' ? RUNES[k].props.find((x) => x.name === value)?.price : RUNES[k][slot][value]?.price; if (p) pay(p, label) }
  if (slot === 'props') { if (idx == null) it.runes.props.push(value); else if (value) it.runes.props[idx] = value; else it.runes.props.splice(idx, 1) }
  else it.runes[slot] = value
}

/* ---------- stacking (#673, owner) ----------
 * Only consumables and other stackables (torches) carry a quantity. Anything else is one row per item: buying 3 daggers,
 * or importing a Pathbuilder row that says 2 daggers, gives 3 (or 2) separate daggers, each with its own runes,
 * nickname and place. */
export const stacks = (c) => !!(c.stack || c.cat === 'Consumables')
function put(id, qty, into) {
  const c = ITEM[id]
  if (stacks(c)) { const same = state.gear.find((g) => g.id === id && g.in === into); if (same) same.qty += qty; else state.gear.push(makeItem(id, { qty, in: into })); return }
  for (let i = 0; i < qty; i++) state.gear.push(makeItem(id, { in: into }))
}
/** Import: a non-stackable row with a quantity above 1 becomes that many rows (each a copy, runes included). */
export function splitStacks(items) {
  return items.flatMap((g) => (g.id && g.qty > 1 && !stacks(ITEM[g.id]) ? Array.from({ length: g.qty }, (_, i) => ({ ...JSON.parse(JSON.stringify(g)), uid: i ? uid() : g.uid, qty: 1 })) : [g]))
}

/* ---------- actions (each one undo entry) ---------- */
export function addItem(id, { qty = 1, buy = false, into = null } = {}) {
  const c = ITEM[id]
  const label = `${buy ? 'Bought' : 'Added'} ${qty > 1 ? qty + ' × ' : ''}${c.name}`
  commit(label)
  put(id, qty, into)
  if (buy) pay(c.price * qty, label)
  state.notice = label
}
// Take B: pay for the whole cart at once, one undo entry.
export function checkout() {
  if (!gs.shop.length) return
  const total = gs.shop.reduce((n, x) => n + x.price * x.qty, 0)
  const label = `Bought ${gs.shop.length} item${gs.shop.length > 1 ? 's' : ''} for ${money(total)}`
  commit(label)
  for (const x of gs.shop) put(x.id, x.qty, x.into)
  pay(total, label)
  gs.shop = []
  state.notice = label
}
export function removeItem(it) {
  commit(`Removed ${shown(it)}`)
  for (const x of contents(it)) x.in = it.in && it.in !== it.uid ? it.in : null
  state.gear.splice(state.gear.indexOf(it), 1)
  if (gs.detail === it.uid) gs.detail = null
}
// #673: an item is worth its base price plus its runes (runeRules.itemValue); it sells for half of that.
export const valueOf = (it) => itemValue(it, state)
export const sellPrice = (it) => Math.floor(valueOf(it).cp / 2)
export function sellItem(it, n = it.qty) {
  const price = sellPrice(it) * n
  commit(`Sold ${n > 1 ? n + ' × ' : ''}${shown(it)}`)
  earn(price, `Sold ${shown(it)}`)
  if (n >= it.qty) { for (const x of contents(it)) x.in = null; state.gear.splice(state.gear.indexOf(it), 1); if (gs.detail === it.uid) gs.detail = null } else it.qty -= n
}
// A nickname is a label on the item, nothing more: blank (or the real name) clears it.
export function setNick(it, v) { v = (v || '').trim(); if (v === it.name) v = ''; if (v === (it.nick || '')) return; commit(v ? `Nicknamed ${it.name} "${v}"` : `Cleared the nickname on ${it.name}`); if (v) it.nick = v; else delete it.nick }
export function setQty(it, q) { q = Math.max(1, q | 0); if (q === it.qty) return; commit(`${shown(it)} × ${q}`); it.qty = q }
export function moveItem(it, dest) {
  if (dest === it.uid) return
  commit(`Moved ${shown(it)} to ${destName(dest)}`)
  it.in = dest
  if (dest === 'stash') { it.on = false; it.raised = false; it.worn = false; it.invested = false }
}
export const destName = (d) => (d == null ? 'carried' : d === 'stash' ? 'Not carried' : (shown(state.gear.find((g) => g.uid === d) || {}) || '?'))
export function toggleInvest(it) { commit(`${it.invested ? 'Uninvested' : 'Invested'} ${shown(it)}`); it.invested = !it.invested; if (it.invested) { it.worn = true; if (it.in === 'stash') it.in = null } }
export function toggleWorn(it) { commit(`${it.worn ? 'Took off' : 'Put on'} ${shown(it)}`); it.worn = !it.worn; if (!it.worn) it.invested = false; if (it.worn && it.in) it.in = null }
export function setAbp(v) { commit(v ? 'Automatic bonus progression on' : 'Automatic bonus progression off'); state.abp = v }
export function reorder() {}

/* ---------- staves and wands as spellcasting sources (#668 decision: automatic, with two limits) ---------- */
// A carried staff or wand makes its own source on the Spells tab, and the source goes when the item goes (sold, deleted,
// Not carried). Limit 1: only if the character casts from the item's tradition (a class, archetype, imported or custom
// caster has it). Limit 2: all usable wands share one "Wands" section. Any item can hold spells: "Attach spells" in the
// Gear row's ... menu sets it.magic, which overrides the catalogue entry's own staff or wand data.
export const itemMagic = (it) => it.magic || (cat(it).staff ? { kind: 'staff', charges: 3, ...cat(it).staff } : cat(it).wand ? { kind: 'wand', ...cat(it).wand } : null)
export const isCaster = (it) => !!itemMagic(it)?.spells?.length
export const castTraditions = () => new Set(sp.casters.filter((c) => !c.fromItem && !c.fromWands && c.type !== 'item').map((c) => c.tradition))
// Why an item with spells has no source on the Spells tab ('' when it has one).
export function noSourceWhy(it) {
  const m = itemMagic(it)
  if (!m?.spells?.length) return 'No spells attached'
  if (notCarried(it)) return 'Not carried'
  if (!castTraditions().has(m.tradition)) return `You don't cast ${m.tradition} spells, so you can't use it`
  return ''
}
// Where the item is, for the source's caption: "held", "worn", "in your Backpack", "carried".
export const whereText = (it) => (it.on ? 'held' : it.worn ? 'worn' : it.in ? `in your ${destName(it.in)}` : 'carried')
export const sourceOf = (it) => sp.casters.find((c) => c.fromItem === it.uid || (c.fromWands && c.wands.includes(it.uid)))
export const wandUsedKey = (uid) => 'wand:' + uid
function syncItemSources() {
  const usable = state.gear.filter((it) => isCaster(it) && !noSourceWhy(it))
  const staves = usable.filter((it) => itemMagic(it).kind === 'staff')
  const wands = usable.filter((it) => itemMagic(it).kind === 'wand')
  for (const c of [...sp.casters]) if ((c.fromItem && !staves.some((it) => it.uid === c.fromItem)) || (c.fromWands && !wands.length)) sp.casters.splice(sp.casters.indexOf(c), 1)
  for (const it of staves) {
    const m = itemMagic(it)
    let c = sp.casters.find((x) => x.fromItem === it.uid)
    if (!c) { c = { key: 'item-' + it.uid, type: 'item', kind: 'staff', abil: 'Int', fromItem: it.uid, adj: {}, slots: {}, table: { label: 'From the item', cite: 'the item' } }; sp.casters.push(c) }
    Object.assign(c, { name: fullName(it), tradition: m.tradition, charges: m.charges || 3, spells: m.spells.map((x) => ({ ...x })), from: { name: fullName(it), where: whereText(it) } })
  }
  if (wands.length) {
    let c = sp.casters.find((x) => x.fromWands)
    if (!c) { c = { key: 'wands', name: 'Wands', type: 'item', kind: 'wands', abil: 'Int', fromWands: true, adj: {}, slots: {}, charges: 1, table: { label: 'From your wands', cite: 'the wands you carry' } }; sp.casters.push(c) }
    const trads = [...new Set(wands.map((w) => itemMagic(w).tradition))]
    Object.assign(c, { wands: wands.map((w) => w.uid), tradition: trads.join(', '),
      spells: wands.flatMap((w) => itemMagic(w).spells.map((x) => ({ ...x, tradition: itemMagic(w).tradition, wand: { uid: w.uid, name: fullName(w), where: whereText(w) } }))) })
  }
}
watch(() => JSON.stringify([state.gear.map((g) => [g.uid, g.name, g.nick, g.in, g.on, g.worn, g.magic, g.runes]), sp.casters.filter((c) => !c.fromItem && !c.fromWands).map((c) => c.tradition)]), syncItemSources, { immediate: true })

/* ---------- attach spells to any item ---------- */
export function setMagic(it, magic) {
  commit(magic ? `Attached spells to ${shown(it)}` : `Removed spells from ${shown(it)}`)
  if (magic) it.magic = magic
  else if (cat(it).staff || cat(it).wand) it.magic = { kind: cat(it).staff ? 'staff' : 'wand', tradition: (cat(it).staff || cat(it).wand).tradition, spells: [] }
  else delete it.magic
}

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
