// PROTOTYPE (#662): spellcasting model for the desktop editor layout prototype. Illustrative data, toy rules, in memory.
// Build data (picks) and table state (cast marks) are separate objects, per the table-state decision (#661).
import { reactive, computed } from 'vue'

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
export const RANKS = [1, 2, 3]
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

export const sp = reactive({
  casters: [wizard(), sorcerer(), unsupported()],
  focus: { pool: 2, sources: [{ from: 'Wizard school (Evoker)', spell: 'Force Bolt' }, { from: 'Wizard thesis (Spell Substitution)', spell: 'Hand of the Apprentice' }] },
  innate: [{ from: 'Gnome ancestry (Wellspring)', spell: 'Faerie Fire', rank: 2, perDay: 1, abil: 'Cha', tradition: 'divine' }, { from: 'Gnome ancestry (Illusion Sense)', spell: 'Ghost Sound', rank: 0, perDay: 0, abil: 'Cha', tradition: 'arcane' }],
  // table state
  used: {}, // 'wiz:2:0': true (prepared slot cast) | 'sorc:1': 2 (spontaneous count) | 'focus': n | 'inn:Faerie Fire': n
  pickFor: null, // { caster key, list: 'cantrips'|'prep'|'rep'|'book', rank, idx } while the spell picker is open
  adjust: null, // caster key while the slot-table dialog is open
  heighten: null,
})

export const byKey = (k) => sp.casters.find((c) => c.key === k)
export const slotCount = (c, r) => (c.slots[r] || 0) + (c.adj[r] || 0)
export const usedAt = (c, r) => (c.type === 'prepared' ? (c.prep[r] || []).filter((_, i) => sp.used[`${c.key}:${r}:${i}`]).length : sp.used[`${c.key}:${r}`] || 0)
export const focusUsed = () => sp.used.focus || 0
export const casterRanks = (c) => Object.keys(c.slots).map(Number).sort()

// Table-state actions. Cast marks never touch the build.
export function castSlot(c, r, i) {
  if (c.type === 'prepared') sp.used[`${c.key}:${r}:${i}`] = !sp.used[`${c.key}:${r}:${i}`]
  else sp.used[`${c.key}:${r}`] = ((sp.used[`${c.key}:${r}`] || 0) + 1 > slotCount(c, r) ? 0 : (sp.used[`${c.key}:${r}`] || 0) + 1)
}
export function cycleFocus() { sp.used.focus = focusUsed() + 1 > sp.focus.pool ? 0 : focusUsed() + 1 }
export function cycleInnate(s) { const k = 'inn:' + s.spell; sp.used[k] = (sp.used[k] || 0) + 1 > s.perDay ? 0 : (sp.used[k] || 0) + 1 }
export function spellsRest(kind) {
  if (kind === 'refocus') { sp.used.focus = Math.max(0, focusUsed() - 1); return }
  for (const k of Object.keys(sp.used)) delete sp.used[k]
}

// Build actions
export function setSpell(pick, name) {
  const c = byKey(pick.key)
  if (pick.list === 'cantrips') { pick.idx == null ? c.cantrips.push(name) : (c.cantrips[pick.idx] = name) }
  else if (pick.list === 'book') c.book.push(name)
  else if (pick.list === 'prep') { c.prep[pick.rank][pick.idx] = name; delete sp.used[`${c.key}:${pick.rank}:${pick.idx}`] }
  else if (pick.list === 'rep') { (c.rep[pick.rank] ||= []); pick.idx == null ? c.rep[pick.rank].push(name) : (c.rep[pick.rank][pick.idx] = name) }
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
    if (c.cantrips.length < c.cantripSlots) out.push(`${c.cantripSlots - c.cantrips.length} cantrip${c.cantripSlots - c.cantrips.length > 1 ? 's' : ''} not prepared`)
    if (c.cantrips.length > c.cantripSlots) out.push(`${c.cantrips.length - c.cantripSlots} cantrips over the limit`)
    for (const r of casterRanks(c)) {
      const list = c.prep[r] || []
      for (let i = 0; i < slotCount(c, r); i++) { const n = list[i]; if (!n) out.push(`Rank ${r} slot ${i + 1} is empty`); else { bad(n, r); if (!c.book.includes(n)) out.push(`${n} is not in the spellbook`) } }
      if (list.length > slotCount(c, r)) out.push(`Rank ${r}: more spells than slots`)
    }
  } else if (c.type === 'spontaneous') {
    c.cantrips.forEach((n) => bad(n, 0))
    if (c.cantrips.length !== c.cantripSlots) out.push(`Cantrips known: ${c.cantrips.length} of ${c.cantripSlots}`)
    for (const r of casterRanks(c)) {
      const list = c.rep[r] || []
      if (list.length !== c.repSize[r]) out.push(`Rank ${r} repertoire: ${list.length} of ${c.repSize[r]}`)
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
  if (!s.t.includes(c.tradition)) why.push(`Not on the ${c.tradition} list`)
  if (list === 'cantrips' && s.r !== 0) why.push('Not a cantrip')
  if (list !== 'cantrips' && s.r === 0) why.push('A cantrip')
  if (rank != null && s.r > rank) why.push(`Rank ${s.r}, above rank ${rank}`)
  if (list === 'prep' && !c.book.includes(name)) why.push('Not in your spellbook')
  if (list === 'rep' && rank != null && s.r !== rank) why.push(`Rank ${s.r}, not rank ${rank}`)
  return why
}
export const allSpells = computed(() => sp.casters.flatMap((c) => c.type === 'prepared' ? [...c.cantrips, ...Object.values(c.prep).flat()] : c.type === 'spontaneous' ? [...c.cantrips, ...Object.values(c.rep).flat()] : []))
