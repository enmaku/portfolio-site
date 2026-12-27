// #668: what the gear screens do with the character's items. The items, and what is held, worn, raised and invested, are the engine's
// (store/gearRows.js, store/hands.js), and so are containers, Bulk and investment, buying, selling and nicknames; runes are worked out here
// until #735.
import { reactive, computed, watch } from 'vue'
import { state, apply, keep, act, view, draft, isWeapon, isHeldItem, notCarried, shown } from '../store/index.js'
import { spellInfo } from '../spells/spells.js'
import { L, encumberedNoteText } from './gearData.js'
import { RUNES } from '../runes/runeData.js'
import { itemInfo, itemNamed } from './catalog.js'
import { toyPart } from '../store/gearRows.js'
import { newUid, costOf, salePrice, copperOf, spend } from '../../engine/index.js'
import { kindOf, activeProps, valueWithRunes } from '../runes/runeRules.js'

// What is open on the gear screens.
export const gs = reactive({
  // drag, over: drag and drop on the Gear tab. picker, detail, runes: the open item picker, item dialog, Runes dialog (uids).
  // flash and otherOpen: jumping from the Gear tab to an item's tab; attach: the item whose spells are being edited (#668)
  flash: null, otherOpen: { Weapons: false, Defense: false }, drag: null, over: null, attach: null, picker: null, detail: null, runes: null })

/** The catalogue entry a row names, with the container reading of an item the rules don't have (#799). */
export const cat = (it) => {
  const info = itemInfo(it.formId || it.id)
  return info ? (it.container ? { ...info, container: it.container } : info) : (it.container ? { container: it.container } : {})
}

/** A row for one more of a catalogue entry, under a uid none of `rows` has. */
export function makeItem(id, extra = {}, rows = state.gear) {
  const c = itemInfo(id)
  const kind = c.kind || ['weapon', 'armor', 'shield'].find((k) => c[k]) || 'item'
  return { uid: newUid(rows), id, name: c.name, kind, qty: 1, in: null, on: false, invested: false, worn: false, grip: c.weapon?.hands || 1, buckler: !!c.shield?.buckler, ...toyPart(), ...extra }
}

// Toy: what the sample characters carry (store/samples.js). Imported: marked imported, plus an item outside the content boundary, kept as an Unsupported entry.
export function starterInventory(preset) {
  const items = []
  const put = (name, extra) => { const it = makeItem(itemNamed(name).id, extra, items); items.push(it); return it }
  if (preset === 'new') { put("Explorer's Clothing", { on: true }); return { items, money: { pp: 0, gp: 15, sp: 0, cp: 0 } } }
  const imp = preset === 'import'
  const own = (name, extra) => put(name, { imported: imp, ...extra })
  const wand = (n, attached = false) => ({ kind: 'wand', attached, tradition: 'arcane', spells: [{ n, r: 1 }] })
  own('Staff', { on: true, grip: 2, runes: { pot: 1, str: 0, props: [] } })
  // #668: the imported character's dagger arrives with spells attached (as a save made with "Attach spells" would), so
  // the option being off can be checked: it still works as a wand.
  own('Dagger', imp ? { magic: wand('Sure Strike', true) } : {})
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
  own('Magic Wand (1st-Rank Spell)', { magic: wand('Force Barrage') })
  own('Tent (Pup)', { in: 'stash' })
  if (imp) items.push({ uid: newUid(items), id: null, name: 'Gunpowder horn (Guns & Gears)', kind: 'item', qty: 1, in: pack, unsupported: 'Gunpowder horn (Guns & Gears)', imported: true, bulkRaw: L, runes: { pot: 0, str: 0, props: [] } })
  return { items, money: imp ? { pp: 0, gp: 84, sp: 9, cp: 7 } : { pp: 0, gp: 31, sp: 4, cp: 0 } }
}

/* ---------- coins ---------- */
export const coinsCp = () => copperOf(state.money)
// For the runes (#735), inside commitGear, after checking the coins reach.
export function pay(cp) { state.money = spend(state.money, cp) || state.money }
export function setCoins(money) { apply({ type: 'setMoney', money }) }
// #889: a coin box takes a whole number, zero or more. A negative or empty entry is refused: the old amount stays and a toast says why.
export function setCoin(k, v) {
  const s = String(v ?? '').trim(); const n = s === '' ? NaN : Number(s)
  if (!Number.isFinite(n) || n < 0) { state.notice = 'Coins must be a whole number, 0 or more'; return false }
  const whole = Math.max(0, Math.floor(n))
  if (whole !== state.money[k]) setCoins({ ...state.money, [k]: whole })
  return true
}

export const containers = () => state.gear.filter((g) => cat(g).container)
export const contents = (c) => state.gear.filter((g) => g.in === c.uid)
export const stash = () => state.gear.filter((g) => g.in === 'stash')

/* ---------- Bulk and investment: the engine's (engine/gear/bulk.js) ---------- */
const NOTHING = { tracked: false, total: 0, coins: 0, limit: 5, max: 10, encumbered: false, overMax: false, of: {}, containers: {} }
export const bulk = computed(() => {
  const b = view.value?.bulk ?? NOTHING
  return { ...b, enc: b.limit, str: view.value?.sheet.attributes.str.modifier ?? 0 }
})
export const encumbered = computed(() => bulk.value.encumbered)
export const overMax = computed(() => bulk.value.overMax)
// #887: over the limit the engine puts Encumbered on the strip, but the player can take it off; the tooltip says which it is.
export const encumberedOn = computed(() => encumbered.value && state.conds.self.some((c) => c.id === 'encumbered'))
export const encumberedNote = computed(() => encumberedNoteText({ overMax: overMax.value, encumbered: encumbered.value, onStrip: encumberedOn.value }))
export const bulkOf = (it) => bulk.value.of[it.uid] ?? 0
export const containerLoad = (c) => bulk.value.containers[c.uid]?.load ?? 0
/** The Bulk inside a container that doesn't count against its wearer now. */
export const containerIgnores = (c) => bulk.value.containers[c.uid]?.ignored ?? 0

export const investment = computed(() => view.value?.investment ?? { count: 0, max: 10 })
export const investable = (it) => it.investable
/** With two apex items invested, what one of them is doing (the engine picks by inventory order); '' when there is nothing to say. */
export function apexNote(it) {
  const a = view.value?.apexOf(it.uid)
  if (!a) return ''
  return a.applying ? `Apex: raising ${a.attribute}` : `Apex: not raising ${a.attribute}. Only one apex item works: ${a.applier}`
}

/* ---------- runes ---------- */
// #673: the name carries the fundamental runes (not under ABP) and the property runes that are etched and active.
export function runeLabel(it) {
  const k = kindOf(it); if (!k || k === 'stone') return ''
  const r = it.runes || {}; const parts = []
  if (k === 'shield') return r.reinf ? RUNES.shield.reinf[r.reinf].name.toLowerCase() : ''
  if (!state.abp) { if (r.pot) parts.push('+' + r.pot); if (r.str) parts.push(RUNES[k].str[r.str].name.toLowerCase()) }
  parts.push(...activeProps(it).map((x) => x.name.toLowerCase()))
  return parts.join(' ')
}
export { shown }
export const fullName = (it) => it.nick || (runeLabel(it) ? `${runeLabel(it).replace(/^./, (c) => c.toUpperCase())} ${it.name.toLowerCase()}` : it.name)

/* ---------- flags (#918) ---------- */
// The item picker tells the player an item above their level, or one needing their GM's access, "can still be added; it will be
// flagged". These are the phrases it says, and the flag itself: the Gear row's mark, the item dialog's line, and nothing to store.
export const levelWhy = (lvl) => `Item ${lvl}, above your level`
export const rarityWhy = (rarity) => `${rarity[0].toUpperCase() + rarity.slice(1)}: needs access from your GM`
/** Why this item is flagged: above the character's level, not common, both, or '' for neither. An item the rules don't have has
 * no level or rarity to read, so it is never flagged. */
export function flagWhy(it) {
  const c = cat(it)
  if (!it.id) return ''
  return [c.lvl > state.level ? levelWhy(c.lvl) : '', c.rarity && c.rarity !== 'common' ? rarityWhy(c.rarity) : ''].filter(Boolean).join(' · ')
}
/* ---------- actions (each one undo entry), all the engine's ---------- */
const place = (dest) => (dest === 'stash' ? 'not-carried' : dest)
/** What `qty` of a catalogue entry costs. */
export const priceOf = (id, qty = 1) => costOf(itemInfo(id)?.entry, qty)
/** Buy, or add for free. False when it was refused: the coins don't reach. Cancelling a step dialog the picker was opened from leaves it. */
export function addItem(id, { qty = 1, buy = false, into = null } = {}) {
  const { changed, label } = keep({ type: buy ? 'buyItem' : 'addItem', item: id, qty, in: place(into) })
  state.notice = changed ? label : `Not enough coins for ${itemInfo(id).name}`
  return changed
}
export function removeItem(it) {
  apply({ type: 'removeItem', uid: it.uid })
  if (gs.detail === it.uid) gs.detail = null
}
/** The item dialog's delete confirmation: what stays loose if it holds anything, and that no coins come back (#919). */
export const deleteMessage = (it) => `Delete ${shown(it)}${contents(it).length ? '? What is inside stays, loose. No coins come back.' : '? No coins come back.'}`
// An item's value with its runes and material, and what `n` of it sell for.
export const valueOf = (it) => valueWithRunes(it)
export const sellPrice = (it, n = it.qty) => salePrice(itemInfo(it.id)?.entry, { qty: n, material: it.material, runes: view.value?.runeLines(it.uid) || [], granted: !!view.value?.character.inventory.items.find((x) => x.uid === it.uid)?.granted })
export function sellItem(it, n = it.qty) {
  const all = n >= it.qty
  apply({ type: 'sellItem', uid: it.uid, qty: n })
  if (all && gs.detail === it.uid) gs.detail = null
}
export const setNick = (it, nickname) => apply({ type: 'setNickname', uid: it.uid, nickname })
export const choicesOf = (it) => view.value?.itemChoices(it.uid) || []
export const snareDcOf = (it) => view.value?.snareDc(it.uid) ?? null
export const chooseForItem = (it, flag, value) => apply({ type: 'chooseForItem', uid: it.uid, flag, value })
export function setQty(it, q) { apply({ type: 'setQty', uid: it.uid, qty: Math.max(1, q | 0) }) }
/** `dest`: a container's uid, 'stash', null for carried (put away), or 'in-use' to hold or wear it. */
export const moveItem = (it, dest) => act({ type: 'moveItem', uid: it.uid, to: place(dest) })
export const destName = (d) => (d == null ? 'carried' : d === 'stash' ? 'Not carried' : (shown(state.gear.find((g) => g.uid === d) || {}) || '?'))
export const toggleInvest = (it) => act({ type: 'invest', uid: it.uid, on: !it.invested })
export const toggleWorn = (it) => act({ type: 'equip', uid: it.uid, on: !it.worn })

/* ---------- staves and wands (#668 decision: automatic sources), the engine's (engine/casting/items.js) ---------- */
/** What an item casts, or null: { kind, attached, tradition, charges, spells: [{ id, name, rank }], choose, why }. */
export const itemMagic = (it) => view.value?.itemMagic(it.uid) || null
export const isCaster = (it) => !!itemMagic(it)?.spells.length
/** Why an item has no source on the Spells tab ('' when it has one). */
export const noSourceWhy = (it) => itemMagic(it)?.why ?? 'No spells yet'

// Where the item is, for a caption: "held", "worn", "invested", "in your Backpack", "Not carried", "carried".
export const whereText = (it) => (it.in ? (it.in === 'stash' ? 'Not carried' : `in your ${destName(it.in)}`) : it.worn || (it.kind === 'armor' && it.on) ? 'worn' : it.on ? 'held' : it.invested ? 'invested' : 'carried')
/** Where an item is, as the item dialog's Where select reads it: `it.in`, or 'in-use' when worn, held or invested (#915). */
export const whereOf = (it) => it.in ?? (inUse(it) ? 'in-use' : null)
/** The item dialog's Where options: Worn and held while it is, then carried loose, its containers, and not carried (#915). */
export const whereOptions = (it) => [
  ...(whereOf(it) === 'in-use' ? [{ label: 'Worn and held', value: 'in-use' }] : []),
  { label: 'Carried (loose)', value: null },
  ...containers().filter((x) => x.uid !== it?.uid).map((x) => ({ label: 'In ' + shown(x), value: x.uid })),
  { label: 'Not carried (stash)', value: 'stash' },
]
/** The item dialog's caption for where it is: "worn", "held", "invested", a container's name, "Not carried" or "carried" (#915). */
export const whereName = (it) => (whereOf(it) === 'in-use' ? whereText(it) : destName(it.in))
/** A Gear tab section header's line: the count in the singular or plural, then its note (#890). */
export const headerText = (n, note) => `${n} item${n === 1 ? '' : 's'}${note ? ' · ' + note : ''}`

/* ---------- attach spells to any item ---------- */
/** The action that sets an item's spells: { kind, attached, tradition, charges, spells: [{ n, r }] }, or null to take them off. */
export const spellsAction = (uid, magic) => ({ type: 'setItemSpells', uid, spells: magic && { ...magic, spells: magic.spells.map((x) => ({ spell: spellInfo(x.n).id, rank: x.r })) } })
export const setMagic = (it, magic) => apply(spellsAction(it.uid, magic))
/** Why the item would have no source with these spells. */
export const draftWhy = (it, magic) => draft(spellsAction(it.uid, magic)).itemMagic(it.uid)?.why ?? ''

/* ---------- encumbered ---------- */
// Over the limit the engine has the character Encumbered; this says so as it happens.
function syncEncumbered(on) {
  if (on && state.conds.self.some((c) => c.id === 'encumbered')) state.notice = `Encumbered: carrying ${Math.round(bulk.value.total * 10) / 10} Bulk, limit ${bulk.value.enc}`
}

// Started by the editor root: keeps the Encumbered condition in step with the gear.
export function startGearSync() {
  const stops = [watch(encumbered, syncEncumbered)]
  return () => stops.forEach((stop) => stop())
}

/* ---------- where an item's state lives (#668 decision: Gear tab organizes, Weapons and Defense hold the toggles) ---------- */
// Worn gear that isn't armor: containers you wear, worn magic items. Listed under Defense > Other worn items.
export const isWearable = (it) => it.wearable
/** In hand or on the body, or invested: what the Gear tab lists under Worn and held. */
export const inUse = (it) => it.on || it.worn || it.invested
export const canUse = (it) => it.wearable || ['weapon', 'held', 'armor', 'shield'].includes(it.kind)
// Carried gear the Weapons and Defense tabs list, and the class of a row or card that was just jumped to. An item the rules don't
// have is listed when it can be worn: armor or a shield from an import is a worn item here (#913).
export const carriedGear = () => state.gear.filter((g) => !notCarried(g) && (!g.unsupported || g.wearable))
export const flashOf = (uid) => (gs.flash === uid ? 'ep-flash' : '')
// The tab (and whether it's under the "Other ..." expansion) that holds this item's toggles, or null. Not carried items have none,
// and an item the rules don't have has one only where its worn toggle is (#913).
export function homeOf(it) {
  if (notCarried(it) || (it.unsupported && !isWearable(it))) return null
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
  if (it) moveItem(it, dest) // the engine refuses what can't go there, and what is there already changes nothing
}
