// #668: what the gear screens do with the character's items. The items, and what is held, worn, raised and invested, are the engine's
// (store/gearRows.js, store/hands.js); containers, Bulk, investment, buying and selling are worked out here until #733 and #734, runes
// until #735, and staves and wands as spellcasting sources.
import { reactive, computed, watch } from 'vue'
import { state, commit, commitGear, engine, isWeapon, isHeldItem, notCarried, shown } from '../store/index.js'
import { sp } from '../spells/spells.js'
import { RUNES, L } from './gearData.js'
import { itemInfo, itemNamed } from './catalog.js'
import { toyPart } from '../store/gearRows.js'
import { newUid } from '../../engine/index.js'
import { kindOf, activeProps, itemValue } from '../runes/runeRules.js'

// What is open on the gear screens.
export const gs = reactive({
  // drag, over: drag and drop on the Gear tab. picker, detail, runes: the open item picker, item dialog, Runes dialog (uids).
  // flash and otherOpen: jumping from the Gear tab to an item's tab; attach: the item whose spells are being edited (#668)
  flash: null, otherOpen: { Weapons: false, Defense: false }, drag: null, over: null, attach: null, picker: null, detail: null, runes: null })

export const cat = (it) => itemInfo(it.id) || {}

/** A row for one more of a catalogue entry, under a uid none of `rows` has. */
export function makeItem(id, extra = {}, rows = state.gear) {
  const c = itemInfo(id)
  const kind = c.kind || ['weapon', 'armor', 'shield'].find((k) => c[k]) || 'item'
  return { uid: newUid(rows), id, name: c.name, kind, qty: 1, in: null, on: false, invested: false, worn: false, grip: c.weapon?.hands || 1, buckler: !!c.shield?.buckler, ...toyPart(id), ...extra }
}

// Toy: what the sample characters carry (store/samples.js). Imported: marked imported, plus an item outside the content boundary, kept as an Unsupported entry.
export function starterInventory(preset) {
  const items = []
  const put = (name, extra) => { const it = makeItem(itemNamed(name).id, extra, items); items.push(it); return it }
  if (preset === 'new') { put("Explorer's Clothing", { on: true }); return { items, money: { pp: 0, gp: 15, sp: 0, cp: 0 } } }
  const imp = preset === 'import'
  const own = (name, extra) => put(name, { imported: imp, ...extra })
  const wand = (n) => ({ kind: 'wand', tradition: 'arcane', spells: [{ n, r: 1 }] })
  own('Staff', { on: true, grip: 2, runes: { pot: 1, str: 0, props: [] } })
  // #668: the imported character's dagger arrives with spells attached (as a save made with "Attach spells" would), so
  // the option being off can be checked: it still works as a wand.
  own('Dagger', imp ? { magic: wand('Sure Strike') } : {})
  own('Crossbow')
  own("Explorer's Clothing", { on: true })
  const pack = own('Backpack', { worn: true }).uid
  own('Leather Armor', { in: pack })
  own('Steel Shield')
  own('Buckler')
  for (const name of ['Spellbook (Blank)', 'Bedroll', 'Rope', 'Writing Set']) own(name, { in: pack })
  own('Rations', { qty: 7, in: pack })
  own('Torch', { qty: 5, in: pack })
  own('Healing Potion (Minor)', { qty: 2, in: pack })
  own('Scroll of 2nd-rank Spell', { in: pack })
  own('Bracers of Missile Deflection', { worn: true, invested: true })
  own('Magic Wand (1st-Rank Spell)', { magic: wand('Magic Missile') })
  own('Tent (Pup)', { in: 'stash' })
  if (imp) items.push({ uid: newUid(items), id: null, name: 'Gunpowder horn (Guns & Gears)', kind: 'item', qty: 1, in: pack, unsupported: 'Gunpowder horn (Guns & Gears)', imported: true, bulkRaw: L, runes: { pot: 0, str: 0, props: [] } })
  return { items, money: imp ? { pp: 0, gp: 84, sp: 9, cp: 7 } : { pp: 0, gp: 31, sp: 4, cp: 0 } }
}

/* ---------- coins ---------- */
export const coinsCp = () => { const m = state.money; return m.pp * 1000 + m.gp * 100 + m.sp * 10 + m.cp }
export const coinCount = () => { const m = state.money; return m.pp + m.gp + m.sp + m.cp }
function setCp(total) { if (total < 0) { state.money = { pp: 0, gp: Math.ceil(total / 100), sp: 0, cp: 0 }; return } const pp = Math.min(state.money.pp, Math.floor(total / 1000)); let r = total - pp * 1000; const g = Math.floor(r / 100); r -= g * 100; const s = Math.floor(r / 10); state.money = { pp, gp: g, sp: s, cp: r - s * 10 } }
export function pay(cp) { setCp(coinsCp() - cp) }
function earn(cp) { setCp(coinsCp() + cp) }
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
// Leftover light items round down. #673 house rule: with No bulk tracking, nothing is ever encumbered or over the maximum.
export const encumbered = computed(() => !state.variants.noBulk && Math.floor(bulk.value.total) > bulk.value.enc)
export const overMax = computed(() => !state.variants.noBulk && Math.floor(bulk.value.total) > bulk.value.max)
export const bulkOf = (it) => carriedTenths(it) / 10

/* ---------- investment ---------- */
export const INVEST_LIMIT = 10
export const investable = (it) => !!cat(it).invested
export const investedCount = () => state.gear.filter((g) => g.invested).length

/* ---------- runes ---------- */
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
/* ---------- stacking (#673, owner) ----------
 * Only consumables and other stackables (torches) carry a quantity. Anything else is one row per item: buying 3 daggers,
 * or importing a Pathbuilder row that says 2 daggers, gives 3 (or 2) separate daggers, each with its own runes,
 * nickname and place. */
export const stacks = (c) => !!(c.stack || c.cat === 'Consumables')
function put(id, qty, into) {
  const c = itemInfo(id)
  if (stacks(c)) { const same = state.gear.find((g) => g.id === id && g.in === into); if (same) same.qty += qty; else state.gear.push(makeItem(id, { qty, in: into })); return }
  for (let i = 0; i < qty; i++) state.gear.push(makeItem(id, { in: into }))
}

/* ---------- actions (each one undo entry) ---------- */
const drop = (it) => state.gear.splice(state.gear.indexOf(it), 1)
export function addItem(id, { qty = 1, buy = false, into = null } = {}) {
  const c = itemInfo(id)
  const label = `${buy ? 'Bought' : 'Added'} ${qty > 1 ? qty + ' × ' : ''}${c.name}`
  commitGear(label, () => { put(id, qty, into); if (buy) pay(c.price * qty) })
  state.notice = label
}
export function removeItem(it) {
  commitGear(`Removed ${shown(it)}`, () => { for (const x of contents(it)) x.in = it.in && it.in !== it.uid ? it.in : null; drop(it) })
  if (gs.detail === it.uid) gs.detail = null
}
// #673: an item is worth its base price plus its runes (runeRules.itemValue); it sells for half of that.
export const valueOf = (it) => itemValue(it, state)
export const sellPrice = (it) => Math.floor(valueOf(it).cp / 2)
export function sellItem(it, n = it.qty) {
  const price = sellPrice(it) * n
  const all = n >= it.qty
  commitGear(`Sold ${n > 1 ? n + ' × ' : ''}${shown(it)}`, () => {
    earn(price)
    if (all) { for (const x of contents(it)) x.in = null; drop(it) } else it.qty -= n
  })
  if (all && gs.detail === it.uid) gs.detail = null
}
// A nickname is a label on the item, nothing more: blank (or the real name) clears it.
export function setNick(it, v) { v = (v || '').trim(); if (v === it.name) v = ''; if (v === (it.nick || '')) return; commitGear(v ? `Nicknamed ${it.name} "${v}"` : `Cleared the nickname on ${it.name}`, () => { if (v) it.nick = v; else delete it.nick }) }
export function setQty(it, q) { q = Math.max(1, q | 0); if (q !== it.qty) commitGear(`${shown(it)} × ${q}`, () => { it.qty = q }) }
/** Put away in a container or left behind, an item isn't in use any more. */
export function moveItem(it, dest) {
  if (dest === it.uid) return
  commitGear(`Moved ${shown(it)} to ${destName(dest)}`, () => { it.in = dest; if (dest) Object.assign(it, { on: false, worn: false, invested: false }) })
}
export const destName = (d) => (d == null ? 'carried' : d === 'stash' ? 'Not carried' : (shown(state.gear.find((g) => g.uid === d) || {}) || '?'))
export function toggleInvest(it) { commitGear(`${it.invested ? 'Uninvested' : 'Invested'} ${shown(it)}`, () => { it.invested = !it.invested; if (it.invested) { if (isWearable(it)) it.worn = true; it.in = null } }) }
export function toggleWorn(it) { commitGear(`${it.worn ? 'Took off' : 'Put on'} ${shown(it)}`, () => { it.worn = !it.worn; if (it.worn) it.in = null; else it.invested = false }) }
export function setAbp(v) { commit(v ? 'Automatic bonus progression on' : 'Automatic bonus progression off'); state.abp = v }

/* ---------- staves and wands as spellcasting sources (#668 decision: automatic, with two limits) ---------- */
// A carried staff or wand makes its own source on the Spells tab, and the source goes when the item goes (sold, deleted,
// Not carried). Limit 1: only if the character casts from the item's tradition (a class, archetype, imported or custom
// caster has it). Limit 2: all usable wands share one "Wands" section. Any item can hold spells: "Attach spells" in the
// Gear row's ... menu sets it.magic. Toy: a published staff doesn't bring its spells yet.
export const itemMagic = (it) => it.magic || null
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
const sourcesKey = () => JSON.stringify([state.gear.map((g) => [g.uid, g.name, g.nick, g.in, g.on, g.worn, g.magic, g.runes]), sp.casters.filter((c) => !c.fromItem && !c.fromWands).map((c) => c.tradition)])

/* ---------- attach spells to any item ---------- */
export function setMagic(it, magic) {
  commit(magic ? `Attached spells to ${shown(it)}` : `Removed spells from ${shown(it)}`)
  if (magic) it.magic = magic
  else delete it.magic
}

/* ---------- encumbered ---------- */
// Crossing the limit adds Encumbered (marked as from Bulk); going back under takes it away. It can still be removed by hand.
function syncEncumbered(on) {
  const has = state.conds.self.some((c) => c.id === 'encumbered')
  if (on && !has) { state.conds.self = [...state.conds.self, { id: 'encumbered', auto: 'Bulk' }]; state.notice = `Encumbered: carrying ${Math.round(bulk.value.total * 10) / 10} Bulk, limit ${bulk.value.enc}` }
  if (!on && has) state.conds.self = state.conds.self.filter((c) => !(c.id === 'encumbered' && c.auto))
}

// Started by the editor root: keeps the item sources on the Spells tab and the Encumbered condition in step with the gear.
export function startGearSync() {
  const stops = [watch(sourcesKey, syncItemSources, { immediate: true }), watch(encumbered, syncEncumbered)]
  return () => stops.forEach((stop) => stop())
}

/* ---------- where an item's state lives (#668 decision: Gear tab organizes, Weapons and Defense hold the toggles) ---------- */
// Worn gear that isn't armor: containers you wear, worn magic items. Listed under Defense > Other worn items.
export const isWearable = (it) => { const c = cat(it); return !c.armor && !c.shield && !!(c.container || c.cat === 'Worn items' || /worn/.test(c.usage || '')) }
// Carried gear the Weapons and Defense tabs list, and the class of a row or card that was just jumped to.
export const carriedGear = () => state.gear.filter((g) => !notCarried(g) && !g.unsupported)
export const flashOf = (uid) => (gs.flash === uid ? 'ep-flash' : '')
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
    const card = document.querySelector(`[data-gear-uid="${it.uid}"]`)
    card?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    card?.querySelector('.ep-hit')?.focus({ preventScroll: true })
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
