// #662: what the Spells tab shows. A caster the rules give (the wizard, the sorcerer) is the engine's: a row here is made from
// `view.casting` after every change (syncCasters), and what is done to it goes back as engine actions. Focus and innate spells
// are the engine's too (`view.sheet`). The other kinds (unsupported, items, custom) are still illustrative data in memory, until
// their tickets move them into the engine the same way: give the row `engine: true` and branch on it below.
import { reactive } from 'vue'
import { rules } from '../rules/rules.js'
import { spellRank, traditionsOf, isFocus } from '../../engine/casting/spells.js'

/** Set by the store (session.js), which this module must not import: `apply(action)` does an engine action. */
export const engine = { apply: null }

// Every spell of the rules as the screens show it: { id, n: name, r: rank (0 = cantrip), t: traditions, s: 'focus', a rarity or '' }.
let listed = null
function spells() {
  const bundle = rules.bundle.value
  if (listed?.bundle !== bundle) {
    const list = (bundle?.entries || []).filter((e) => e.category === 'spell').map((e) => {
      const rarity = e.system.traits?.rarity
      return { id: e.id, n: e.name, r: spellRank(e), t: traditionsOf(e), s: isFocus(e) ? 'focus' : rarity && rarity !== 'common' ? rarity : '' }
    }).sort((a, b) => a.n.localeCompare(b.n))
    listed = { bundle, list, byName: new Map(list.map((x) => [x.n, x])) }
  }
  return listed
}
export const catalog = () => spells().list
export const spellInfo = (n) => spells().byName.get(n)
const idOf = (n) => spellInfo(n)?.id
export const rl = (r) => (r === 0 ? 'Cantrips' : `Rank ${r}`)

const unsupported = () => ({
  key: 'unk', name: 'Elementalist (Pathbuilder import)', type: 'unsupported', tradition: 'primal', abil: 'Wis', rank: 1,
  table: { label: 'No table in the rules bundle', cite: 'Imported as sent; the editor has no table for this caster', hand: false },
  slots: { 1: 2 }, adj: {}, readonly: ['Produce Flame', 'Burning Hands'],
})

const samples = () => ({ casters: [unsupported()] })
const none = () => ({ focus: { pool: 0, used: 0, sources: [] }, innate: [] })
export const sp = reactive({
  ...samples(),
  ...none(),
  // table state of the casters that aren't the engine's
  used: {}, // 'custom-x:2:0': true (prepared slot cast) | 'custom-x:1': 2 (spontaneous count)
  pickFor: null, // { caster key, list: 'cantrips'|'prep'|'rep'|'book', rank, idx } while the spell picker is open
  adjust: null, // caster key while the slot-table dialog is open
  heighten: null,
  editSource: null, // caster key of a custom source open in the source dialog
})

/** A spontaneous caster's lists by name. `granted`: "<rank>:<name>" of what the class gives, which can't be deleted. */
function known(c) {
  const name = (rank, id) => (rank ? c.repertoire[rank] : c.cantrips)?.find((r) => r.id === id)?.name
  return {
    rep: Object.fromEntries(Object.entries(c.repertoire).map(([r, list]) => [r, list.map((x) => x.name)])), repSize: { ...c.repSize },
    sig: Object.fromEntries(Object.entries(c.signature).map(([r, ids]) => [r, ids.map((id) => name(Number(r), id)).filter(Boolean)])), canSign: !!c.signing,
    granted: [...c.cantrips, ...Object.values(c.repertoire).flat()].filter((r) => r.from === 'granted').map((r) => `${r.rank}:${r.name}`),
  }
}
export const isGranted = (c, rank, name) => !!c.granted?.includes(`${rank}:${name}`)
export const isSignature = (c, rank, name) => c.canSign !== false && !!c.sig?.[rank]?.includes(name)
/** Whether an engine repertoire already has a spell at a rank (0: among the cantrips). */
export const isKnown = (c, rank, name) => c.engine && c.type === 'spontaneous' && !!(rank ? c.rep[rank] : c.cantrips)?.includes(name)

const ABILITIES = { str: 'Str', dex: 'Dex', con: 'Con', int: 'Int', wis: 'Wis', cha: 'Cha' }

/** Focus spells by their source, innate spells by their tradition: each group has the stat keys of its DC and attack. */
function syncGranted(view) {
  const { focus, innate, stats } = view.sheet
  sp.focus = {
    pool: focus.pool, used: focus.used,
    sources: Object.entries(focus.sources).map(([as, s]) => ({
      key: as, name: s.name, tradition: s.tradition, abil: ABILITIES[s.attribute], dc: `spell-dc:focus:${as}`, atk: `spell-attack:focus:${as}`,
      spells: focus.spells.filter((x) => x.as === as).map((x) => ({ id: x.spell, n: x.name, from: x.from, rank: x.rank, cantrip: x.cantrip })),
    })),
  }
  // A spell added to the class's casting is listed here only while no source of the class takes it.
  const rows = innate.filter((r) => r.casting !== 'class' || !view.casting.length)
  const groups = new Map()
  for (const r of rows) {
    const key = r.casting === 'class' ? 'class' : r.tradition
    const dc = `spell-dc:innate:${r.tradition}`
    if (!groups.has(key)) {
      groups.set(key, key === 'class'
        ? { key, name: 'Added to your class’s spells', rows: [] }
        : { key, name: 'Innate', tradition: r.tradition, abil: 'Cha', rows: [], ...(stats[dc] && { dc, atk: `spell-attack:innate:${r.tradition}` }) })
    }
    groups.get(key).rows.push({ id: r.spell, n: r.name, from: r.from, rank: r.rank, per: r.per, max: r.max, used: r.used, key: r.key })
  }
  sp.innate = [...groups.values()]
}

/** The rows of the engine's casters, before the others. `view`: the engine's view of the open character. */
export function syncCasters(view) {
  const names = (list) => list.map((r) => r.name)
  const rows = view.casting.map((c) => ({
    engine: true, key: c.key, kind: c.kind, name: c.name, type: c.type, tradition: c.tradition || '', abil: c.ability[0].toUpperCase() + c.ability.slice(1),
    table: { label: c.table.name, cite: c.table.cite, hand: true },
    // `slots` as the table has them, the curriculum's among them; `adj` the custom modifiers.
    slots: Object.fromEntries(Object.entries(c.table.slots).map(([r, n]) => [r, n + (c.table.curriculum[r] || 0)])), adj: { ...c.modifiers }, curriculum: { ...c.table.curriculum },
    cantripSlots: c.cantripSlots, cantrips: names(c.cantrips), issues: c.issues, used: { ...c.used },
    // `school`: the spells open to a source though off its list (a curriculum, an archetype's bloodline spells).
    ...(c.type === 'spontaneous' ? { ...known(c), school: c.also } : {
      book: names(c.spellbook), prep: Object.fromEntries(Object.entries(c.prepared).map(([r, list]) => [r, names(list)])), school: c.curriculum,
    }),
  }))
  sp.casters.splice(0, sp.casters.length, ...rows, ...sp.casters.filter((c) => !c.engine))
  syncGranted(view)
}

/** Toy: a sample character's spellcasting; a blank character has none. */
export function openSpells(preset) {
  Object.assign(sp, preset === 'new' ? { casters: [] } : samples(), none(), { used: {} })
}

const KEPT = ['casters', 'used']
/** Toy: a character's spellcasting as text, to keep with it, and back. */
export const spellsNow = () => JSON.stringify(Object.fromEntries(KEPT.map((k) => [k, k === 'casters' ? sp.casters.filter((c) => !c.engine) : sp[k]])))
export function restoreSpells(text) {
  if (!text) return
  const kept = JSON.parse(text)
  // 'wiz' and 'sorc' were the illustrative wizard (before #737) and sorcerer (before #738), which saved characters carry.
  // Characters saved before #739 also carry illustrative focus and innate spells.
  Object.assign(sp, { used: kept.used, casters: kept.casters.filter((c) => !c.engine && !['wiz', 'sorc'].includes(c.key)) })
}

export const byKey = (k) => sp.casters.find((c) => c.key === k)
export const slotCount = (c, r) => (c.slots[r] || 0) + (c.adj[r] || 0)
export const usedAt = (c, r) => (c.engine ? c.used[r] : sp.used[`${c.key}:${r}`]) || 0
export const casterRanks = (c) => [...new Set([...Object.keys(c.slots), ...Object.keys(c.adj)].map(Number))].filter((r) => r in c.slots || slotCount(c, r) > 0).sort((a, b) => a - b)
export const topRank = (c) => Math.max(0, ...casterRanks(c))
export const missingRanks = (c) => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter((r) => !casterRanks(c).includes(r))

// Table-state actions. Cast marks never touch the build.
export function castSlot(c, r) {
  const u = usedAt(c, r); const next = u + 1 > slotCount(c, r) ? 0 : u + 1
  if (c.engine) engine.apply({ type: 'useSlots', source: c.key, rank: r, used: next })
  else sp.used[`${c.key}:${r}`] = next
}
const next = (used, max) => (used + 1 > max ? 0 : used + 1)
export function cycleFocus() { engine.apply({ type: 'useFocus', used: next(sp.focus.used, sp.focus.pool) }) }
export function cycleInnate(s) { engine.apply({ type: 'useInnate', key: s.key, used: next(s.used, s.max) }) }
export function spellsRest(kind) {
  if (kind !== 'refocus') for (const k of Object.keys(sp.used)) delete sp.used[k]
}

// Build actions
export function setSpell(pick0, name) {
  let pick = pick0
  const c = byKey(pick.key)
  if (c.engine) {
    const spell = idOf(name)
    if (c.type === 'spontaneous') {
      if (pick.list === 'cantrips' && pick.idx != null) engine.apply({ type: 'swapSpell', source: c.key, spell: idOf(c.cantrips[pick.idx]), rank: 0, to: spell })
      else engine.apply({ type: 'learnSpell', source: c.key, spell, rank: pick.list === 'cantrips' ? 0 : pick.rank })
    } else if (pick.list === 'cantrips') engine.apply({ type: 'setCantrip', source: c.key, spell, index: pick.idx })
    else if (pick.list === 'book') engine.apply({ type: 'learnSpell', source: c.key, spell })
    else engine.apply({ type: 'prepare', source: c.key, rank: pick.rank, spell })
    return
  }
  if (pick.list === 'cantrips') { pick.idx == null ? c.cantrips.push(name) : (c.cantrips[pick.idx] = name) }
  else if (pick.list === 'book') c.book.push(name)
  else if (pick.list === 'prep') { c.prep[pick.rank][pick.idx] = name; delete sp.used[`${c.key}:${pick.rank}:${pick.idx}`] }
  else if (pick.list === 'heighten' || pick.list === 'again') prepareAt(c, pick.rank, name)
  else if (pick.list === 'item') c.spells.push({ n: name, r: spellInfo(name)?.r ?? 1 })
  else if (pick.list === 'rep') { pick = { ...pick, rank: pick.rank ?? spellInfo(name)?.r ?? 1 }; (c.rep[pick.rank] ||= []); pick.idx == null ? c.rep[pick.rank].push(name) : (c.rep[pick.rank][pick.idx] = name) }
}
export function removeSpell(c, list, rank, idx) {
  if (c.engine) {
    if (c.type !== 'spontaneous') return engine.apply({ type: 'setCantrip', source: c.key, spell: null, index: idx })
    const at = list === 'cantrips' ? 0 : rank
    return engine.apply({ type: 'forgetSpell', source: c.key, spell: idOf((at ? c.rep[at] : c.cantrips)[idx]), rank: at })
  }
  if (list === 'cantrips') c.cantrips.splice(idx, 1)
  else if (list === 'book') c.book.splice(idx, 1)
  else if (list === 'prep') c.prep[rank][idx] = null
  else if (list === 'rep') { const n = c.rep[rank].splice(idx, 1)[0]; if (isSignature(c, rank, n)) delete c.sig[rank] }
}
export function toggleSignature(c, r, n) {
  if (c.engine) return engine.apply({ type: 'setSignature', source: c.key, spell: idOf(n), rank: r, on: !isSignature(c, r, n) })
  c.sig ||= {}; isSignature(c, r, n) ? delete c.sig[r] : (c.sig[r] = [n])
}
export function setAdjust(c, r, d) {
  if (c.engine) return engine.apply({ type: 'setModifier', stat: `spell-slots:${c.key}:${r}`, amount: d, name: `${c.name} rank ${r} slots` })
  d ? (c.adj[r] = d) : delete c.adj[r]
}

// Warn-and-allow checks, returned as text. The real editor derives these from the engine.
export function issuesOf(c) {
  if (c.engine) return c.issues
  const out = []
  const bad = (n, r) => { const s = spellInfo(n); if (!s) return; if (!s.t.includes(c.tradition) && s.s !== 'focus') out.push(`${n} is not on the ${c.tradition} list`); if (r != null && s.r > r) out.push(`${n} is rank ${s.r}, above the rank ${r} slot`) }
  if (c.type === 'prepared') {
    c.cantrips.forEach((n) => bad(n, 0))
    if (!c.custom && c.cantrips.length < c.cantripSlots) out.push(`${c.cantripSlots - c.cantrips.length} cantrip${c.cantripSlots - c.cantrips.length > 1 ? 's' : ''} not prepared`)
    if (!c.custom && c.cantrips.length > c.cantripSlots) out.push(`${c.cantrips.length - c.cantripSlots} cantrips over the limit`)
    for (const r of casterRanks(c)) {
      const list = c.prep[r] || []
      if (list.length < slotCount(c, r)) out.push(`Rank ${r}: ${slotCount(c, r) - list.length} slot${slotCount(c, r) - list.length > 1 ? 's' : ''} unprepared`)
      if (list.length > slotCount(c, r)) out.push(`Rank ${r}: ${list.length} prepared, only ${slotCount(c, r)} slots`)
      list.forEach((n) => { bad(n, r); if (!c.book.includes(n)) out.push(`${n} is not in the spellbook`) })
    }
  }
  if (c.type === 'prepared') c.book.forEach((n) => { const r = spellInfo(n)?.r ?? 1; if (r > topRank(c)) out.push(`${n} (rank ${r}) is above your highest slot rank and is not shown`) })
  if (c.type === 'spontaneous') for (const r of Object.keys(c.rep).map(Number)) if (!casterRanks(c).includes(r) && c.rep[r].length) out.push(`Rank ${r} repertoire (${c.rep[r].join(', ')}) has no slots and is not shown`)
  if (c.type === 'item') {
    // #668: a Wands section mixes traditions; each spell is checked against its own wand's tradition.
    c.spells.forEach((x) => (x.tradition ? spellInfo(x.n) && !spellInfo(x.n).t.includes(x.tradition) && out.push(`${x.n} is not on the ${x.tradition} list`) : bad(x.n, null)))
  } else if (c.type === 'spontaneous') {
    c.cantrips.forEach((n) => bad(n, 0))
    if (!c.custom && c.cantrips.length !== c.cantripSlots) out.push(`Cantrips known: ${c.cantrips.length} of ${c.cantripSlots}`)
    for (const r of casterRanks(c)) {
      const list = c.rep[r] || []
      if (!c.custom && list.length !== (c.repSize[r] ?? 0)) out.push(`Rank ${r} repertoire: ${list.length} of ${c.repSize[r] ?? 0}`)
      list.forEach((n) => bad(n, r))
    }
  }
  return out
}

export const stats = (c, engine) => {
  if (c.engine) return { dc: engine.byKey[`spell-dc:${c.key}`]?.value, atk: engine.byKey[`spell-attack:${c.key}`]?.value }
  const ab = engine.mods[c.abil] ?? 0
  const prof = 2 // trained everywhere in this toy
  return { dc: 10 + ab + engine.L + prof, atk: ab + engine.L + prof }
}
export const eligible = (c, list, rank, name) => {
  const s = spellInfo(name); const why = []
  if (!s) return why
  if (s.s === 'focus') return ['Focus spell, granted by a feature, not chosen here']
  if (list === 'item') return s.t.includes(c.tradition) ? why : [`Not on the ${c.tradition} list`]
  const curriculum = c.school?.includes(s.id)
  if (c.tradition && !s.t.includes(c.tradition) && !curriculum) why.push(`Not on the ${c.tradition} list`)
  if (list === 'cantrips' && s.r !== 0) why.push('Not a cantrip')
  if (list === 'cantrips' && c.engine && c.type === 'prepared' && !c.book.includes(name) && !curriculum) why.push('Not in your spellbook')
  if (list !== 'cantrips' && list !== 'book' && s.r === 0) why.push('A cantrip')
  if (rank != null && s.r > rank) why.push(`Rank ${s.r}, above rank ${rank}`)
  if (rank == null && list !== 'cantrips' && s.r > topRank(c)) why.push(`Rank ${s.r}, above your highest slot rank (${topRank(c)})`)
  if (list === 'prep' && !c.book.includes(name)) why.push('Not in your spellbook')
  if (list === 'rep' && rank != null && s.r !== rank) why.push(`Rank ${s.r}, not rank ${rank}`)
  return why
}

// Spellbook (what a prepared caster knows) vs prepared (what is checked today). Prepared is kept per rank of the spell.
export const isPrepared = (c, name) => (c.prep[spellInfo(name)?.r ?? 1] || []).includes(name)
export function togglePrepared(c, name) {
  const r = spellInfo(name)?.r ?? 1
  const i = (c.prep[r] || []).indexOf(name)
  if (i >= 0) unprepareAt(c, r, i)
  else prepareAt(c, r, name)
}
export function removeFromBook(c, name) {
  if (c.engine) return engine.apply({ type: 'forgetSpell', source: c.key, spell: idOf(name) })
  c.book.splice(c.book.indexOf(name), 1); for (const r of Object.keys(c.prep)) c.prep[r] = c.prep[r].filter((n) => n !== name)
}
// Heightened and repeat preparations: every entry in a rank's prepared list beyond the one base-rank toggle per spell.
// Each comes back with its index in c.prep[r] so it can be unprepared on its own.
export function extraPrepared(c, r) {
  const seen = new Set(); const out = []
  ;(c.prep[r] || []).forEach((n, i) => { const base = spellInfo(n)?.r ?? 1; if (base === r && !seen.has(n)) { seen.add(n); return } out.push({ n, i, base, again: base === r }) })
  return out
}
export const heightenOptions = (c, r) => c.book.map((n) => ({ n, base: spellInfo(n)?.r ?? 1 })).filter((x) => x.base > 0 && x.base <= r).sort((a, b) => b.base - a.base || a.n.localeCompare(b.n))
export function prepareAt(c, r, name) {
  if (c.engine) engine.apply({ type: 'prepare', source: c.key, rank: r, spell: idOf(name) })
  else (c.prep[r] ||= []).push(name)
}
export function unprepareAt(c, r, i) {
  if (c.engine) engine.apply({ type: 'unprepare', source: c.key, rank: r, index: i })
  else c.prep[r].splice(i, 1)
}
export const preparedCount = (c, r) => (c.prep[r] || []).length
export const spellbookByRank = (c) => [...new Set(c.book.map((n) => spellInfo(n)?.r ?? 1))].sort().map((rank) => ({ rank, names: c.book.filter((n) => (spellInfo(n)?.r ?? 1) === rank) }))

// Custom sources (a house-rule caster, an item you don't track in Gear): not inferred from rules, the import or your gear,
// so they can be deleted. A staff or wand you carry gets its source from Gear instead (#668).
// Rules-inferred casters (class, archetype) cannot; the imported unsupported caster is not rules-inferred either, so it can.
export const SOURCE_KINDS = [
  { value: 'staff', label: 'Charges per day (staff-like)', type: 'item' },
  { value: 'wand', label: 'Uses per day (wand-like, scrolls)', type: 'item' },
  { value: 'prepared', label: 'Custom prepared caster', type: 'prepared' },
  { value: 'spontaneous', label: 'Custom spontaneous caster', type: 'spontaneous' },
]
export function addSource({ name, kind, tradition, abil, charges }) {
  const k = SOURCE_KINDS.find((x) => x.value === kind)
  const base = { key: `custom-${crypto.randomUUID().slice(0, 8)}`, name, type: k.type, kind, tradition, abil, custom: true, adj: {}, slots: {}, table: { label: 'Added by you', cite: 'added by you, not from the rules or an import' } }
  if (k.type === 'item') Object.assign(base, { charges: Number(charges) || 1, spells: [] })
  if (k.type === 'prepared') Object.assign(base, { cantripSlots: 0, cantrips: [], book: [], prep: {} })
  if (k.type === 'spontaneous') Object.assign(base, { cantripSlots: 0, cantrips: [], rep: {}, repSize: {}, sig: {} })
  sp.casters.push(base)
}
export const deletable = (c) => !!c.custom || c.type === 'unsupported'
export function deleteSource(c) { sp.casters.splice(sp.casters.indexOf(c), 1); for (const k of Object.keys(sp.used)) if (k.startsWith(c.key + ':')) delete sp.used[k] }
export const chargesUsed = (c) => sp.used[`${c.key}:charges`] || 0
export function cycleCharges(c) { const u = chargesUsed(c); sp.used[`${c.key}:charges`] = u + 1 > c.charges ? 0 : u + 1 }
export function updateSource(c, { name, tradition, abil, charges }) { Object.assign(c, { name, tradition, abil }); if (c.type === 'item') { c.charges = Math.max(1, Number(charges) || 1); if (chargesUsed(c) > c.charges) sp.used[`${c.key}:charges`] = c.charges } }
