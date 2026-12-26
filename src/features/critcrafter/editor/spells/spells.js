// #662: the spellcasting model. Illustrative data, toy rules, in memory.
// Build data (picks) and table state (cast marks) are separate objects, per the table-state decision (#661).
import { reactive } from 'vue'

// name: [rank (0 = cantrip), traditions, school/kind]. A tiny stand-in catalogue.
const T = { A: 'arcane', D: 'divine', O: 'occult', P: 'primal' }
const raw = {
  'Electric Arc': [0, 'AP', 'evocation'], Shield: [0, 'AO', 'abjuration'], 'Detect Magic': [0, 'ADOP', 'divination'], Prestidigitation: [0, 'AOP', 'evocation'],
  'Telekinetic Projectile': [0, 'AO', 'evocation'], 'Ghost Sound': [0, 'AOD', 'illusion'], Light: [0, 'ADOP', 'evocation'], Daze: [0, 'ADO', 'enchantment'], 'Produce Flame': [0, 'P', 'evocation'],
  'Magic Missile': [1, 'AO', 'evocation'], Grease: [1, 'AP', 'conjuration'], 'Sure Strike': [1, 'AO', 'divination'], 'Fear': [1, 'ADOP', 'enchantment'], Feather: [1, 'AO', 'transmutation'],
  'Mage Armor': [1, 'AO', 'abjuration'], 'Force Barrage': [1, 'AO', 'evocation'], 'Burning Hands': [1, 'AP', 'evocation'], Heal: [1, 'DP', 'necromancy'], 'Faerie Fire': [2, 'ADOP', 'evocation'],
  'Mirror Image': [2, 'AO', 'illusion'], Invisibility: [2, 'AO', 'illusion'], Web: [2, 'AP', 'conjuration'], 'Dispel Magic': [2, 'ADOP', 'abjuration'], 'Acid Arrow': [2, 'AP', 'conjuration'],
  Fireball: [3, 'AP', 'evocation'], Haste: [3, 'AOP', 'transmutation'], Slow: [3, 'AOP', 'transmutation'], 'Lightning Bolt': [3, 'AP', 'evocation'], Paralyze: [3, 'AO', 'enchantment'], 'Levitate': [2, 'AO', 'transmutation'],
  'Force Bolt': [0, 'A', 'focus'], 'Gouging Claw': [0, 'A', 'focus'], 'Hand of the Apprentice': [0, 'A', 'focus'], 'Arcane Countermeasure': [0, 'A', 'focus'],
}
export const CATALOG = Object.entries(raw).map(([n, [r, t, s]]) => ({ n, r, t: [...t].map((k) => T[k]), s }))
export const spellInfo = (n) => CATALOG.find((x) => x.n === n)
export const rl = (r) => (r === 0 ? 'Cantrips' : `Rank ${r}`)

const wizard = () => ({
  key: 'wiz', name: 'Wizard', type: 'prepared', tradition: 'arcane', abil: 'Int', rank: 3,
  table: { label: 'Wizard spell slots table', cite: 'Player Core, Wizard class, Spell Slots per Day table', hand: true },
  slots: { 1: 3, 2: 3, 3: 2 }, adj: {}, cantripSlots: 5,
  cantrips: ['Shield', 'Electric Arc', 'Detect Magic', 'Prestidigitation', 'Telekinetic Projectile'],
  book: ['Magic Missile', 'Grease', 'Sure Strike', 'Fear', 'Mage Armor', 'Mirror Image', 'Invisibility', 'Web', 'Dispel Magic', 'Fireball', 'Haste', 'Slow'],
  prep: { 1: ['Magic Missile', 'Grease', 'Mage Armor'], 2: ['Mirror Image', 'Invisibility', 'Web'], 3: ['Fireball', 'Haste'] },
})
const sorcerer = () => ({
  key: 'sorc', name: 'Sorcerer Dedication', type: 'spontaneous', tradition: 'divine', abil: 'Cha', rank: 1, archetype: true,
  table: { label: 'Basic Sorcerer Spellcasting (archetype)', cite: 'Player Core 2, Sorcerer archetype: Basic Spellcasting, Expert Spellcasting', hand: true },
  slots: { 1: 2, 2: 1 }, adj: {}, cantripSlots: 2, repSize: { 1: 2, 2: 1 },
  cantrips: ['Light', 'Daze'],
  rep: { 1: ['Heal', 'Fear'], 2: ['Faerie Fire'] }, sig: { 1: 'Heal' },
})
const unsupported = () => ({
  key: 'unk', name: 'Elementalist (Pathbuilder import)', type: 'unsupported', tradition: 'primal', abil: 'Wis', rank: 1,
  table: { label: 'No table in the rules bundle', cite: 'Imported as sent; the editor has no table for this caster', hand: false },
  slots: { 1: 2 }, adj: {}, readonly: ['Produce Flame', 'Burning Hands'],
})

const samples = () => ({
  casters: [wizard(), sorcerer(), unsupported()],
  focus: { pool: 2, sources: [{ from: 'Wizard school (Evoker)', spell: 'Force Bolt' }, { from: 'Wizard thesis (Spell Substitution)', spell: 'Hand of the Apprentice' }] },
  innate: [{ from: 'Gnome ancestry (Wellspring)', spell: 'Faerie Fire', rank: 2, perDay: 1, abil: 'Cha', tradition: 'divine' }, { from: 'Gnome ancestry (Illusion Sense)', spell: 'Ghost Sound', rank: 0, perDay: 0, abil: 'Cha', tradition: 'arcane' }],
})
export const sp = reactive({
  ...samples(),
  // table state
  used: {}, // 'wiz:2:0': true (prepared slot cast) | 'sorc:1': 2 (spontaneous count) | 'focus': n | 'inn:Faerie Fire': n
  pickFor: null, // { caster key, list: 'cantrips'|'prep'|'rep'|'book', rank, idx } while the spell picker is open
  adjust: null, // caster key while the slot-table dialog is open
  heighten: null,
  editSource: null, // caster key of a custom source open in the source dialog
})

/** Toy: a sample character's spellcasting; a blank character has none. */
export function openSpells(preset) {
  Object.assign(sp, preset === 'new' ? { casters: [], focus: { pool: 0, sources: [] }, innate: [] } : samples(), { used: {} })
}

const KEPT = ['casters', 'focus', 'innate', 'used']
/** Toy: a character's spellcasting as text, to keep with it, and back. */
export const spellsNow = () => JSON.stringify(Object.fromEntries(KEPT.map((k) => [k, sp[k]])))
export const restoreSpells = (text) => { if (text) Object.assign(sp, JSON.parse(text)) }

export const byKey = (k) => sp.casters.find((c) => c.key === k)
export const slotCount = (c, r) => (c.slots[r] || 0) + (c.adj[r] || 0)
export const usedAt = (c, r) => sp.used[`${c.key}:${r}`] || 0
export const focusUsed = () => sp.used.focus || 0
export const casterRanks = (c) => [...new Set([...Object.keys(c.slots), ...Object.keys(c.adj)].map(Number))].filter((r) => r in c.slots || slotCount(c, r) > 0).sort((a, b) => a - b)
export const topRank = (c) => Math.max(0, ...casterRanks(c))
export const missingRanks = (c) => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter((r) => !casterRanks(c).includes(r))

// Table-state actions. Cast marks never touch the build.
export function castSlot(c, r) { const u = usedAt(c, r); sp.used[`${c.key}:${r}`] = u + 1 > slotCount(c, r) ? 0 : u + 1 }
export function cycleFocus() { sp.used.focus = focusUsed() + 1 > sp.focus.pool ? 0 : focusUsed() + 1 }
export function cycleInnate(s) { const k = 'inn:' + s.spell; sp.used[k] = (sp.used[k] || 0) + 1 > s.perDay ? 0 : (sp.used[k] || 0) + 1 }
export function spellsRest(kind) {
  if (kind === 'refocus') { sp.used.focus = Math.max(0, focusUsed() - 1); return }
  for (const k of Object.keys(sp.used)) delete sp.used[k]
}

// Build actions
export function setSpell(pick0, name) {
  let pick = pick0
  const c = byKey(pick.key)
  if (pick.list === 'cantrips') { pick.idx == null ? c.cantrips.push(name) : (c.cantrips[pick.idx] = name) }
  else if (pick.list === 'book') c.book.push(name)
  else if (pick.list === 'prep') { c.prep[pick.rank][pick.idx] = name; delete sp.used[`${c.key}:${pick.rank}:${pick.idx}`] }
  else if (pick.list === 'heighten' || pick.list === 'again') prepareAt(c, pick.rank, name)
  else if (pick.list === 'item') c.spells.push({ n: name, r: spellInfo(name)?.r ?? 1 })
  else if (pick.list === 'rep') { pick = { ...pick, rank: pick.rank ?? spellInfo(name)?.r ?? 1 }; (c.rep[pick.rank] ||= []); pick.idx == null ? c.rep[pick.rank].push(name) : (c.rep[pick.rank][pick.idx] = name) }
}
export function removeSpell(c, list, rank, idx) {
  if (list === 'cantrips') c.cantrips.splice(idx, 1)
  else if (list === 'book') c.book.splice(idx, 1)
  else if (list === 'prep') c.prep[rank][idx] = null
  else if (list === 'rep') { const n = c.rep[rank].splice(idx, 1)[0]; if (c.sig?.[rank] === n) delete c.sig[rank] }
}
export function toggleSignature(c, r, n) { c.sig ||= {}; c.sig[r] === n ? delete c.sig[r] : (c.sig[r] = n) }
export const setAdjust = (c, r, d) => { d ? (c.adj[r] = d) : delete c.adj[r] }

// Warn-and-allow checks, returned as text. The real editor derives these from the engine.
export function issuesOf(c) {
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
  const ab = engine.mods[c.abil] ?? 0
  const prof = 2 // trained everywhere in this toy
  return { dc: 10 + ab + engine.L + prof, atk: ab + engine.L + prof }
}
export const eligible = (c, list, rank, name) => {
  const s = spellInfo(name); const why = []
  if (!s) return why
  if (s.s === 'focus') return ['Focus spell, granted by a feature, not chosen here']
  if (list === 'item') return s.t.includes(c.tradition) ? why : [`Not on the ${c.tradition} list`]
  if (!s.t.includes(c.tradition)) why.push(`Not on the ${c.tradition} list`)
  if (list === 'cantrips' && s.r !== 0) why.push('Not a cantrip')
  if (list !== 'cantrips' && s.r === 0) why.push('A cantrip')
  if (rank != null && s.r > rank) why.push(`Rank ${s.r}, above rank ${rank}`)
  if (rank == null && list !== 'cantrips' && s.r > topRank(c)) why.push(`Rank ${s.r}, above your highest slot rank (${topRank(c)})`)
  if (list === 'prep' && !c.book.includes(name)) why.push('Not in your spellbook')
  if (list === 'rep' && rank != null && s.r !== rank) why.push(`Rank ${s.r}, not rank ${rank}`)
  return why
}

// Spellbook (what a prepared caster knows) vs prepared (what is checked today). Prepared is kept per rank of the spell.
export const isPrepared = (c, name) => (c.prep[spellInfo(name)?.r ?? 1] || []).includes(name)
export function togglePrepared(c, name) { const r = spellInfo(name)?.r ?? 1; const l = (c.prep[r] ||= []); const i = l.indexOf(name); i >= 0 ? l.splice(i, 1) : l.push(name) }
export function removeFromBook(c, name) { c.book.splice(c.book.indexOf(name), 1); for (const r of Object.keys(c.prep)) c.prep[r] = c.prep[r].filter((n) => n !== name) }
// Heightened and repeat preparations: every entry in a rank's prepared list beyond the one base-rank toggle per spell.
// Each comes back with its index in c.prep[r] so it can be unprepared on its own.
export function extraPrepared(c, r) {
  const seen = new Set(); const out = []
  ;(c.prep[r] || []).forEach((n, i) => { const base = spellInfo(n)?.r ?? 1; if (base === r && !seen.has(n)) { seen.add(n); return } out.push({ n, i, base, again: base === r }) })
  return out
}
export const heightenOptions = (c, r) => c.book.map((n) => ({ n, base: spellInfo(n)?.r ?? 1 })).filter((x) => x.base <= r).sort((a, b) => b.base - a.base || a.n.localeCompare(b.n))
export function prepareAt(c, r, name) { (c.prep[r] ||= []).push(name) }
export function unprepareAt(c, r, i) { c.prep[r].splice(i, 1) }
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
