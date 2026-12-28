// #662: what the Spells tab shows. Every source the rules or the player give is the engine's: a row here is made from
// `view.casting` and `view.itemSources` after every change (syncCasters), and what is done to it goes back as engine actions.
// Focus and innate spells are the engine's too (`view.sheet`), and so is a caster the rules don't have that an import kept
// (#800): it shows read-only with its spells.
import { reactive } from 'vue'
import { rules } from '../rules/rules.js'
import { spellRank, traditionsOf, isFocus } from '../../engine/casting/spells.js'
import { ro } from '../viewerLink/view.js' // #974: a read-only character's prepared spells are not the visitor's to change

/** Set by the store (session.js), which this module must not import: `apply(action)` does an engine action. */
export const engine = { apply: null }

// Every spell of the rules as the screens show it: { id, n: name, r: rank (0 = cantrip), t: traditions, s: 'focus', a rarity or '' }.
let listed = null
function spells() {
  const bundle = rules.bundle.value
  if (listed?.bundle !== bundle) {
    const list = (bundle?.entries || []).filter((e) => e.category === 'spell').map((e) => {
      const rarity = e.system.traits?.rarity
      return { id: e.id, n: e.name, r: spellRank(e), t: traditionsOf(e), traits: e.system.traits?.value || [], s: isFocus(e) ? 'focus' : rarity && rarity !== 'common' ? rarity : '' }
    }).sort((a, b) => a.n.localeCompare(b.n))
    listed = { bundle, list, byName: new Map(list.map((x) => [x.n, x])) }
  }
  return listed
}
export const catalog = () => spells().list
export const spellInfo = (n) => spells().byName.get(n)
const idOf = (n) => spellInfo(n)?.id
export const rl = (r) => (r === 0 ? 'Cantrips' : `Rank ${r}`)

/** A caster the rules don't have, kept as the import sent it (#800): its spells by rank, read-only. */
function unsupportedRow(c) {
  const refs = [...(c.cantrips || []), ...Object.values(c.repertoire || {}).flat(), ...(c.spellbook || []), ...Object.values(c.prepared || {}).flat()]
  const seen = new Set()
  const spells = refs.filter((r) => !seen.has(r.name) && seen.add(r.name)).map((r) => ({ n: r.name, r: r.rank || 0 })).sort((a, b) => a.r - b.r || a.n.localeCompare(b.n))
  return {
    engine: true, key: c.key, kind: c.kind, name: c.name, type: 'unsupported', tradition: c.tradition || '', abil: short(c.ability),
    table: { label: 'Unsupported caster', cite: 'Kept as imported; the editor has no rules for this caster' },
    slots: { ...c.table.slots, ...c.table.curriculum }, adj: { ...c.modifiers }, used: { ...c.used }, spells,
  }
}

const none = () => ({ focus: { pool: 0, used: 0, sources: [] }, innate: [], thralls: [] })
export const sp = reactive({
  casters: [],
  ...none(),
  // table state of the casters that aren't the engine's
  used: {}, // 'unk:1': 2 (slots spent)
  pickFor: null, // { caster key, list: 'cantrips'|'prep'|'rep'|'book'|'item', rank, idx } while the spell picker is open
  adjust: null, // caster key while the slot-table dialog is open
  heighten: null,
  editSource: null, // caster key of a custom source open in the source dialog
})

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
  // A necromancer's thralls: a stat block and the limit that source creates them by, never a pet (engine/thralls.js).
  sp.thralls = view.thralls.map((t) => ({
    key: t.key, kind: t.kind, name: t.name, attack: t.attack, dice: t.dice, limit: t.limit, also: t.also, notes: t.notes, enhancement: t.enhancement,
    level: t.stats.level, hp: t.stats.hp, speed: t.stats.speed, size: t.stats.size, duration: t.stats.duration, note: t.stats.note,
    traits: t.stats.traits.join(', '), immunities: t.stats.immunities.join(', '), damage: t.stats.damage.length > 1 ? `${t.stats.damage.slice(0, -1).join(', ')} or ${t.stats.damage.at(-1)}` : t.stats.damage[0],
  }))
}

/** A spontaneous caster's lists by name. `granted`: "<rank>:<name>" of what the class gives, which can't be deleted. */
function known(c) {
  const name = (rank, id) => (rank ? c.repertoire[rank] : c.cantrips)?.find((r) => r.id === id)?.name
  const namedByRank = (marks = {}) => Object.fromEntries(Object.entries(marks).map(([r, ids]) => [r, ids.map((id) => name(Number(r), id)).filter(Boolean)]))
  return {
    rep: Object.fromEntries(Object.entries(c.repertoire).map(([r, list]) => [r, list.map((x) => x.name)])), repSize: { ...c.repSize },
    sig: namedByRank(c.signature), locked: namedByRank(c.locked), canSign: !!c.signing,
    granted: [...c.cantrips, ...Object.values(c.repertoire).flat()].filter((r) => r.from === 'granted').map((r) => `${r.rank}:${r.name}`),
    today: [...c.cantrips, ...Object.values(c.repertoire).flat()].filter((r) => r.from === 'daily').map((r) => `${r.rank}:${r.name}`),
    // What feats add: see casting/view.js.
    uses: c.uses, daily: c.daily, crossblooded: c.crossblooded || null,
  }
}
export const isGranted = (c, rank, name) => !!c.granted?.includes(`${rank}:${name}`)
/** Added for the day by a feat: gone after the next daily preparations. */
export const isForToday = (c, rank, name) => !!c.today?.includes(`${rank}:${name}`)
export const isLocked = (c, rank, name) => c.canSign !== false && !!c.locked?.[rank]?.includes(name)
export const isSignature = (c, rank, name) => isLocked(c, rank, name) || (c.canSign !== false && !!c.sig?.[rank]?.includes(name))
/** Whether an engine repertoire already has a spell at a rank (0: among the cantrips). */
export const isKnown = (c, rank, name) => c.engine && c.type === 'spontaneous' && !!(rank ? c.rep[rank] : c.cantrips)?.includes(name)

const short = (ability) => ability[0].toUpperCase() + ability.slice(1)

/** Where an item is, for its source's caption. */
function whereIs(gear, uid) {
  const g = gear.find((x) => x.uid === uid)
  if (g.held) return 'held'
  if (g.worn) return 'worn'
  const box = gear.find((x) => x.uid === g.in)
  return box ? `in your ${box.nickname || box.name}` : 'carried'
}

/** The row of a source that runs on charges or uses: a staff, the wands together, or one of the player's own. */
function chargedRow(s, gear) {
  const base = { engine: true, key: s.key, type: 'item', name: s.name, tradition: s.tradition, abil: s.ability ? short(s.ability) : '', adj: {}, slots: {}, issues: s.issues }
  const spells = s.spells.map((x) => ({ n: x.name, r: x.rank, index: x.index }))
  if (s.kind === 'wands') {
    return { ...base, kind: 'wands', fromWands: true, wands: s.spells.map((w) => w.uid), spells: s.spells.map((w) => ({
      n: w.name, r: w.rank, used: w.used, max: w.max, key: w.key, wand: { uid: w.uid, name: w.item, where: whereIs(gear, w.uid) },
    })) }
  }
  const counted = { ...base, spells, charges: s.max, spent: s.used, ...(s.expend && { expend: s.expend, extra: s.extra }) }
  if (s.kind === 'nexus') return { ...counted, kind: 'staff', nexus: true }
  if (s.kind === 'staff') return { ...counted, kind: 'staff', fromItem: s.uid, from: { name: s.name, where: whereIs(gear, s.uid) } }
  return { ...counted, kind: s.type === 'charges' ? 'staff' : 'wand', sourceKind: s.type, custom: true, table: { cite: 'added by you' } }
}

/** The rows of the engine's sources, before the others. `view`: the engine's view of the open character. */
export function syncCasters(view) {
  const names = (list) => list.map((r) => r.name)
  const rows = view.casting.map((c) => c.unsupported ? unsupportedRow(c) : {
    engine: true, key: c.key, kind: c.kind, name: c.name, type: c.type, tradition: c.tradition || '', abil: short(c.ability),
    ...(c.custom && { custom: true, sourceKind: c.type }),
    table: { label: c.table.name, cite: c.table.cite, hand: true },
    // `slots` as the table has them, the curriculum's among them; `adj` the custom modifiers.
    slots: Object.fromEntries(Object.entries(c.table.slots).map(([r, n]) => [r, n + (c.table.curriculum[r] || 0)])), adj: { ...c.modifiers }, curriculum: { ...c.table.curriculum },
    ...(c.font && { font: c.font, fontSpells: c.curriculum.map((id) => c.spellbook.find((r) => r.id === id)?.name) }), cantripSlots: c.cantripSlots, cantrips: names(c.cantrips), issues: c.issues, used: { ...c.used },
    // `school`: the spells open to a source though off its list (a curriculum, an archetype's bloodline spells).
    ...(c.type === 'spontaneous' ? { ...known(c), school: c.also } : {
      book: names(c.spellbook), prep: Object.fromEntries(Object.entries(c.prepared).map(([r, list]) => [r, names(list)])), school: [...c.curriculum, ...c.also],
      // `fixed` are the spells that can't be deleted: what a patron or lesson taught the familiar, and without a spellbook (a
      // cleric) those at hand that the deity and the font give.
      ...(c.taught && { fixed: c.taught.map((id) => c.spellbook.find((r) => r.id === id)?.name) }),
      ...(c.fromList && { fromList: true, fixed: [...c.granted.map((s) => s.id), ...(c.font ? c.curriculum : [])].map((id) => c.spellbook.find((r) => r.id === id)?.name) }),
    }),
  })
  const items = view.itemSources.map((s) => chargedRow(s, view.gear))
  sp.casters.splice(0, sp.casters.length, ...rows, ...items, ...sp.casters.filter((c) => !c.engine))
  syncGranted(view)
}

/** Toy: a sample character's spellcasting; a blank character has none. */
export function openSpells() {
  Object.assign(sp, { casters: [] }, none(), { used: {} })
}

const KEPT = ['casters', 'used']
/** Toy: a character's spellcasting as text, to keep with it, and back. */
export const spellsNow = () => JSON.stringify(Object.fromEntries(KEPT.map((k) => [k, k === 'casters' ? sp.casters.filter((c) => !c.engine) : sp[k]])))
export function restoreSpells(text) {
  if (!text) return
  const kept = JSON.parse(text)
  // Characters saved earlier carry illustrative casters (and focus and innate spells), which the engine's have replaced.
  Object.assign(sp, { used: kept.used, casters: kept.casters.filter((c) => !c.engine && c.type === 'unsupported') })
}

/** The rows of the plan step that learns or picks spells, from the engine's choice. `chosen` is the staged ids. A row with
 * `why` can't be chosen and is hidden until Show ineligible: where each pick is of another rank, a rank already picked. */
export function learnRows(w, chosen, { q, showHigh, showBad } = {}) {
  const needle = (q || '').trim().toLowerCase()
  const used = new Set(w.pick?.distinct ? w.options.filter((o) => o.rank > 0 && chosen.has(o.id)).map((o) => o.rank) : [])
  return w.options
    .filter((o) => (!needle || o.name.toLowerCase().includes(needle)) && (showHigh || o.rank <= w.cap || chosen.has(o.id)))
    .map((o) => ({ ...o, why: used.has(o.rank) && !chosen.has(o.id) ? `rank ${o.rank} already picked` : '' }))
    .filter((o) => showBad || !o.why)
}

export const byKey = (k) => sp.casters.find((c) => c.key === k)
export const slotCount = (c, r) => (c.slots[r] || 0) + (c.adj[r] || 0)
/** The line under a rank's name. A divine font's slots are counted apart from the rest, which a modifier changes first. */
export function rankCaption(c, r) {
  if (c.type !== 'prepared') return (c.rep[r] || []).length + (c.custom ? '' : '/' + (c.repSize[r] ?? 0)) + ' known'
  const total = slotCount(c, r)
  const caption = `${preparedCount(c, r)}/${total} prepared`
  const font = c.font ? Math.min(c.curriculum[r] || 0, total) : 0
  if (!font) return caption
  return `${caption} · ${total - font} ${total - font === 1 ? 'slot' : 'slots'} + ${font} ${c.font} (${c.fontSpells.join(' or ')} only)`
}
export const usedAt = (c, r) => (c.engine ? c.used?.[r] : sp.used[`${c.key}:${r}`]) || 0
export const casterRanks = (c) => [...new Set([...Object.keys(c.slots), ...Object.keys(c.adj)].map(Number))].filter((r) => r in c.slots || slotCount(c, r) > 0).sort((a, b) => a - b)
export const topRank = (c) => Math.max(0, ...casterRanks(c))
/** A source with no spell slots yet (a new custom caster, an archetype before its slot feats) explains itself in the spell picker. */
export const NO_SLOTS_HINT = 'No spell slots yet. Use Spell slots to add them, then choose spells here.'
export const noSlotsYet = (c, list, rank) => !!c && rank == null && (list === 'rep' || list === 'book') && !casterRanks(c).length
const matchesSearch = (name, q) => name.toLowerCase().includes((q || '').toLowerCase())
/** The spell picker's list rows for a search text (`null` when Quasar's clearable q-input is cleared) and its filter toggles. */
export function pickerRows(c, pick, { q = '', offList = false, showHigher = false, showBad = false } = {}) {
  if (noSlotsYet(c, pick.list, pick.rank)) return []
  const fromBook = ['heighten', 'again'].includes(pick.list)
  const wrongKind = (s) => s.why.some((w) => w === 'A cantrip' || w === 'Not a cantrip')
  const offTradition = (s) => s.why.some((w) => w.startsWith('Not on the'))
  const isHigher = (s) => s.why.some((w) => w.includes('above your highest slot rank'))
  const out = fromBook
    ? c.book.map(spellInfo).filter(Boolean).filter((s) => (pick.list === 'heighten' ? s.r > 0 && s.r < pick.rank : s.r === pick.rank) && matchesSearch(s.n, q)).map((s) => ({ ...s, why: [] })).sort((a, b) => b.r - a.r || a.n.localeCompare(b.n))
    : catalog().filter((s) => s.s !== 'focus' && matchesSearch(s.n, q)).map((s) => ({ ...s, why: eligible(c, pick.list, pick.rank, s.n) }))
  return out.filter((s) => (pick.list === 'daily' || !wrongKind(s)) && (offList || !offTradition(s)) && (showHigher || !isHigher(s)) && (showBad || !s.why.some((w) => !w.startsWith('Not on the') && !w.includes('above your highest slot rank')))).sort((a, b) => a.r - b.r || a.n.localeCompare(b.n))
}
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
export function setSpell(pick, name) {
  const c = byKey(pick.key)
  const spell = idOf(name)
  if (pick.list === 'daily') engine.apply({ type: 'setDaily', source: c.key, key: pick.daily, spell, rank: pick.rank ?? 0 })
  else if (c.type === 'item') engine.apply({ type: 'addSourceSpell', source: c.key, spell })
  else if (pick.list === 'heighten' || pick.list === 'again') prepareAt(c, pick.rank, name)
  else if (c.type === 'spontaneous') {
    if (pick.list === 'cantrips' && pick.idx != null) engine.apply({ type: 'swapSpell', source: c.key, spell: idOf(c.cantrips[pick.idx]), rank: 0, to: spell })
    else engine.apply({ type: 'learnSpell', source: c.key, spell, rank: pick.list === 'cantrips' ? 0 : pick.rank })
  } else if (pick.list === 'cantrips') engine.apply({ type: 'setCantrip', source: c.key, spell, index: pick.idx })
  else if (pick.list === 'book') engine.apply({ type: 'learnSpell', source: c.key, spell })
  else engine.apply({ type: 'prepare', source: c.key, rank: pick.rank, spell })
}
/** Takes the spell staged in the spell picker and closes it: the Accept button's path and Enter's. Nothing without one, or when it is already known. */
export function acceptPick({ staged, known = false, pick, rank }) {
  if (!staged || known) return false
  if (pick.draft) pick.draft.onPick(staged, pick.idx)
  else setSpell(rank == null ? pick : { ...pick, rank }, staged)
  sp.pickFor = null
  return true
}
export function removeSpell(c, list, rank, idx) {
  if (c.type === 'item') return engine.apply({ type: 'removeSourceSpell', source: c.key, index: c.spells[idx].index })
  if (c.type !== 'spontaneous') return engine.apply({ type: 'setCantrip', source: c.key, spell: null, index: idx })
  const at = list === 'cantrips' ? 0 : rank
  return engine.apply({ type: 'forgetSpell', source: c.key, spell: idOf((at ? c.rep[at] : c.cantrips)[idx]), rank: at })
}
export const cycleExtra = (c, x) => engine.apply({ type: 'useExtra', source: c.key, key: x.key, used: next(x.used, x.max) })
export const pickDaily = (c, d) => { sp.pickFor = { key: c.key, list: 'daily', daily: d.key, rank: null } }
export const clearDaily = (c, d) => engine.apply({ type: 'setDaily', source: c.key, key: d.key, spell: null })
export const toggleCrossblooded = (c, o) => engine.apply({ type: 'setCrossblooded', source: c.key, spell: o.id, on: !o.on })
export function toggleSignature(c, r, n) { if (!isLocked(c, r, n)) engine.apply({ type: 'setSignature', source: c.key, spell: idOf(n), rank: r, on: !isSignature(c, r, n) }) }
/** Staff Nexus: the charges from the spells expended at today's preparations. */
export function setExtra(c, extra) { engine.apply({ type: 'setStaffExtra', source: c.key, extra: Number(extra) || 0 }) }
/** `d`: the rank's custom modifier. A source of the player's own has no table under one: its slots themselves change. */
export function setAdjust(c, r, d) {
  if (c.custom) return engine.apply({ type: 'setSourceSlots', source: c.key, rank: r, count: (c.slots[r] || 0) + d })
  return engine.apply({ type: 'setModifier', stat: `spell-slots:${c.key}:${r}`, amount: d, name: `${c.name} rank ${r} slots` })
}

// Warn-and-allow checks, returned as text: the engine's.
export const issuesOf = (c) => c.issues || []

/** The DC and attack of a caster the engine has; `engine`: the store's numbers. */
export const stats = (c, engine) => ({ dc: engine.byKey[`spell-dc:${c.key}`]?.value, atk: engine.byKey[`spell-attack:${c.key}`]?.value })
export const eligible = (c, list, rank, name) => {
  const s = spellInfo(name); const why = []
  if (!s) return why
  if (s.s === 'focus') return ['Focus spell, granted by a feature, not chosen here']
  if (list === 'item') {
    if (!s.t.includes(c.tradition)) why.push(`Not on the ${c.tradition} list`)
    // A wand holds one spell of its rank, never a cantrip.
    if (rank != null && s.r === 0) why.push('A cantrip')
    else if (rank != null && s.r > rank) why.push(`Rank ${s.r}, above rank ${rank}`)
    return why
  }
  if (list === 'daily') {
    const row = c.daily.find((d) => d.key === sp.pickFor?.daily)
    if (!row) return why
    const has = isKnown(c, s.r, name) || Object.values(c.rep).some((l) => l.includes(name)) || c.cantrips.includes(name)
    if (!s.t.includes(row.tradition) && !(has && !row.unknown)) why.push(`Not on the ${row.tradition} list`)
    if (row.trait && !s.traits.includes(row.trait)) why.push(`Not a ${row.trait} spell`)
    if (row.unknown && has) why.push('Already known')
    if (s.r > topRank(c)) why.push(`Rank ${s.r}, above your highest slot rank (${topRank(c)})`)
    return why
  }
  const curriculum = c.school?.includes(s.id)
  if (c.tradition && !s.t.includes(c.tradition) && !curriculum) why.push(`Not on the ${c.tradition} list`)
  if (list === 'cantrips' && s.r !== 0) why.push('Not a cantrip')
  if (list === 'cantrips' && c.engine && c.type === 'prepared' && !c.fromList && !c.book.includes(name) && !curriculum) why.push('Not in your spellbook')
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
  if (!canPrepare()) return
  const r = spellInfo(name)?.r ?? 1
  const i = (c.prep[r] || []).indexOf(name)
  if (i >= 0) unprepareAt(c, r, i)
  else prepareAt(c, r, name)
}
export const removeFromBook = (c, name) => engine.apply({ type: 'forgetSpell', source: c.key, spell: idOf(name) })
// Heightened and repeat preparations: every entry in a rank's prepared list beyond the one base-rank toggle per spell.
// Each comes back with its index in c.prep[r] so it can be unprepared on its own.
export function extraPrepared(c, r) {
  const seen = new Set(); const out = []
  ;(c.prep[r] || []).forEach((n, i) => { const base = spellInfo(n)?.r ?? 1; if (base === r && !seen.has(n)) { seen.add(n); return } out.push({ n, i, base, again: base === r }) })
  return out
}
export const heightenOptions = (c, r) => c.book.map((n) => ({ n, base: spellInfo(n)?.r ?? 1 })).filter((x) => x.base > 0 && x.base <= r).sort((a, b) => b.base - a.base || a.n.localeCompare(b.n))
/** `#974`: preparing is build data (CONTEXT.md), so a read-only character refuses it: its bolts are a picture. */
const canPrepare = () => !ro.value
export const prepareAt = (c, r, name) => canPrepare() && engine.apply({ type: 'prepare', source: c.key, rank: r, spell: idOf(name) })
export const unprepareAt = (c, r, i) => canPrepare() && engine.apply({ type: 'unprepare', source: c.key, rank: r, index: i })
export const preparedCount = (c, r) => (c.prep[r] || []).length
export const spellbookByRank = (c) => [...new Set(c.book.map((n) => spellInfo(n)?.r ?? 1))].sort().map((rank) => ({ rank, names: c.book.filter((n) => (spellInfo(n)?.r ?? 1) === rank) }))

// Custom sources (a house-rule caster, an item you don't track in Gear) are the player's, so they can be changed and deleted.
// A staff or wand you carry gets its source from Gear instead (#668), and the rules' casters cannot be deleted. An imported
// unsupported caster is neither, so it can.
export const SOURCE_KINDS = [
  { value: 'charges', label: 'Charges per day (staff-like)' },
  { value: 'uses', label: 'Uses per day (wand-like, scrolls)' },
  { value: 'prepared', label: 'Custom prepared caster' },
  { value: 'spontaneous', label: 'Custom spontaneous caster' },
]
const sourceAction = ({ name, tradition, abil, charges }) => ({ name, tradition, ability: abil.toLowerCase(), charges })
export const addSource = (f) => engine.apply({ type: 'addSource', kind: f.kind, ...sourceAction(f) })
export const updateSource = (c, f) => engine.apply({ type: 'updateSource', source: c.key, ...sourceAction(f) })
export const setCharges = (c, charges) => updateSource(c, { name: c.name, tradition: c.tradition, abil: c.abil, charges })
export const deletable = (c) => !!c.custom || c.type === 'unsupported'
export function deleteSource(c) {
  if (c.engine) return engine.apply({ type: 'deleteSource', source: c.key })
  sp.casters.splice(sp.casters.indexOf(c), 1)
  for (const k of Object.keys(sp.used)) if (k.startsWith(c.key + ':')) delete sp.used[k]
}
const useCharges = (source, used) => engine.apply({ type: 'useCharges', source, used })
export const cycleCharges = (c) => useCharges(c.key, next(c.spent, c.charges))
export const cycleWand = (x) => useCharges(x.key, next(x.used, x.max))
