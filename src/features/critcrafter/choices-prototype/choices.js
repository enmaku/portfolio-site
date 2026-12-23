// PROTOTYPE, THROWAWAY (#669 "How are the level-up choices the prototype leaves out made?"). Toy model for the choices the
// level-up prototype (#664) left out: spells learned at level-up (wizard spellbook), choices inside a feat (Assurance's
// skill, Additional Lore's Lore, Skill Training's skill, Adapted Cantrip's cantrip, a dedication's training), Lore skills,
// and name and other character details. Three takes switch with ?ch=A|B|C:
//   A  every choice is a plan step (rows in the planner, walked by the step dialog)
//   B  a choice sits inside the step it belongs to (feat picker detail pane, a per-level "Class features" step, skill lists)
//   C  a choice lives where it shows (Spells tab, Feats tab, the sheet's Skills card, the Details tab); the plan only reminds
// The data lives in state.ch (in the undo snapshot). Toy rules, unverified: Player Core gives a wizard 10 cantrips and 5
// rank-1 spells at level 1 and 2 spells per level after; the toy catalogue only has 8 arcane cantrips, so it asks for 5.
import { computed, reactive, watch } from 'vue'
import { state, commit } from '../editor-prototype/store.js'
import { CATALOG, sp } from '../editor-prototype/spells.js'
import { SKILL_NAMES } from '../levelup-prototype/progression.js'

export const cx = reactive({ variant: 'A', learnFor: null, subFor: null, loreAdd: false, detailsOpen: false, flash: null })

export const NAMES = { A: 'Every choice is a plan step', B: 'Inside the step it belongs to', C: 'Where it shows' }

// Choices inside a feat. kind: skill (trained: must already be trained; untrained: must not be), lore, cantrip.
export const SUBS = {
  Assurance: { label: 'Skill', kind: 'skill', need: 'trained', text: 'Choose a skill you are trained in.' },
  'Additional Lore': { label: 'Lore', kind: 'lore', text: 'Become trained in a Lore of your choice; it rises to expert at 3, master at 7 and legendary at 15.' },
  'Skill Training': { label: 'Skill', kind: 'skill', need: 'untrained', lore: true, text: 'Become trained in a skill of your choice (a Lore counts).' },
  'Adapted Cantrip': { label: 'Cantrip', kind: 'cantrip', text: 'Choose a cantrip from a tradition other than arcane; you cast it as an arcane spell.' },
  'Rogue Dedication': { label: 'Trained skill', kind: 'skill', need: 'untrained', text: 'Become trained in Thievery and one skill of your choice (toy entry).' },
}
export const COMMON_LORES = ['Academia Lore', 'Accounting Lore', 'Architecture Lore', 'Art Lore', 'Circus Lore', 'Engineering Lore', 'Farming Lore', 'Fishing Lore', 'Fortune-Telling Lore', 'Games Lore', 'Genealogy Lore', 'Gladiatorial Lore', 'Guild Lore', 'Heraldry Lore', 'Herbalism Lore', 'Hunting Lore', 'Labor Lore', 'Legal Lore', 'Library Lore', 'Mercantile Lore', 'Midwifery Lore', 'Milling Lore', 'Mining Lore', 'Sailing Lore', 'Scribing Lore', 'Stabling Lore', 'Tanning Lore', 'Theater Lore', 'Underworld Lore', 'Warfare Lore']
export const DETAIL_FIELDS = [['name', 'Name'], ['player', 'Player'], ['pronouns', 'Pronouns'], ['age', 'Age'], ['height', 'Height'], ['weight', 'Weight'], ['deity', 'Deity (if not a class choice)'], ['ethnicity', 'Ethnicity'], ['nationality', 'Nationality'], ['birthplace', 'Birthplace'], ['appearance', 'Appearance'], ['personality', 'Personality'], ['notes', 'Notes']]
export const blankDetails = () => Object.fromEntries(DETAIL_FIELDS.map(([k]) => [k, '']))

export function blankCh() { return { subs: {}, learned: {}, extraBook: [], lores: [], details: blankDetails() } }
// A sub-choice is keyed by slot and feat, so changing the feat drops the old answer.
export const subKey = (slot) => `${slot.id}:${slot.value}`
export const subDef = (slot) => (slot && slot.kind === 'feat' && slot.value ? SUBS[slot.value] : null)
export const subVal = (slot) => state.ch?.subs[subKey(slot)] || null

const isWizard = () => state.slots.find((s) => s.id === 'cls')?.value === 'Wizard'
// How many spells a level adds to the spellbook, and the highest rank it may take.
export function spellsWanted(L) {
  if (!isWizard()) return null
  return L === 1 ? { cantrips: 5, spells: 5, cap: 1 } : { cantrips: 0, spells: 2, cap: Math.ceil(L / 2) }
}
export const learnedAt = (L) => state.ch?.learned[L] || []
export function learnStatus(L) {
  const w = spellsWanted(L); if (!w) return null
  const got = learnedAt(L).map((n) => CATALOG.find((c) => c.n === n)).filter(Boolean)
  const c = got.filter((x) => x.r === 0).length; const s = got.filter((x) => x.r > 0).length
  const over = got.filter((x) => x.r > w.cap).map((x) => x.n)
  return { ...w, c, s, done: c >= w.cantrips && s >= w.spells, over, text: got.map((x) => x.n).join(', ') }
}
export const learnText = (L) => { const st = learnStatus(L); return st ? (st.text || '') : '' }

/* ---------- writes (one undo entry each) ---------- */
export function setSub(slot, v) { commit(`${slot.value} (L${slot.level}): ${v || 'cleared'}`); if (v) state.ch.subs[subKey(slot)] = v; else delete state.ch.subs[subKey(slot)] }
export function setLearned(L, names) { commit(`Spellbook (L${L}): ${names.join(', ') || 'cleared'}`); state.ch.learned[L] = [...names] }
export function setDetails(d) { commit('Character details'); state.ch.details = { ...d } }
export function addLore(name, from) { commit(`Add ${name}`); state.ch.lores.push({ name, from }) }
export function removeLore(name) { commit(`Remove ${name}`); state.ch.lores = state.ch.lores.filter((l) => l.name !== name) }
export const charName = () => state.ch?.details.name || 'Unnamed character'

/* ---------- options ---------- */
// Skill ranks come from the level-up prototype's skillsAt (it knows lores too, see build.js).
export function subOptions(slot, skillsAt) {
  const d = subDef(slot); if (!d) return []
  if (d.kind === 'cantrip') return CATALOG.filter((c) => c.r === 0 && c.s !== 'focus' && !c.t.includes('arcane')).map((c) => ({ name: c.n, why: '', note: c.t.join(', ') }))
  if (d.kind === 'lore') return COMMON_LORES.map((name) => ({ name, why: '' }))
  const have = skillsAt(slot.level, null)
  const names = [...SKILL_NAMES, ...have.lores()]
  return names.map((name) => {
    const r = have.rank(name)
    const why = d.need === 'trained' ? (r ? '' : 'Not trained') : (r ? 'Already trained' : '')
    return { name, rank: r, why }
  })
}

/* ---------- presets ---------- */
export function presetCh(name) {
  const ch = blankCh()
  if (name === 'new') return ch
  ch.details = { ...blankDetails(), name: 'Ysolde Vane', player: 'D.', pronouns: 'she/her', age: '27', ethnicity: 'Taldan', nationality: 'Andoran', birthplace: 'Almas', appearance: 'Ink-stained fingers, a scholar\'s satchel.' }
  ch.learned = { 1: ['Shield', 'Electric Arc', 'Detect Magic', 'Prestidigitation', 'Telekinetic Projectile', 'Magic Missile', 'Grease', 'Sure Strike', 'Fear', 'Mage Armor'], 2: ['Feather', 'Burning Hands'], 3: ['Mirror Image', 'Invisibility'], 4: ['Web', 'Dispel Magic'] }
  if (name === 'import') ch.learned[5] = ['Fireball', 'Haste']
  ch.extraBook = ['Slow'] // copied from a scroll, outside level-up (Learn a Spell)
  return ch
}

// The wizard's spellbook on the Spells tab follows what was learned (rank 1 and up) plus anything added outside level-up.
export function syncBook() {
  const wiz = sp.casters.find((c) => c.key === 'wiz')
  if (!wiz || !state.ch) return
  const all = Object.entries(state.ch.learned).filter(([L]) => +L <= state.level).flatMap(([, v]) => v)
  const info = (n) => CATALOG.find((c) => c.n === n)
  wiz.book = [...new Set([...all.filter((n) => info(n)?.r > 0), ...state.ch.extraBook])].sort((a, b) => (info(a)?.r || 0) - (info(b)?.r || 0))
  const cantrips = all.filter((n) => info(n)?.r === 0)
  if (cantrips.length) wiz.cantrips = cantrips
}
// Started by the page: a top-level watch would read `state` before store.js finishes loading (circular imports).
export function startSync() { return watch(() => [JSON.stringify(state.ch?.learned), state.level], syncBook, { immediate: true }) }

// Open choices made outside the planner in take C (counted in the plan badge and the attention list).
export const elsewhereTodos = computed(() => {
  if (cx.variant !== 'C' || !state.ch) return []
  const out = []
  for (let L = 1; L <= state.level; L++) { const st = learnStatus(L); if (st && !st.done) out.push({ kind: 'spells', level: L, label: `Learn ${L === 1 ? 'your starting spells' : (st.spells - st.s) + ' spell' + (st.spells - st.s > 1 ? 's' : '')} (L${L})`, where: 'Spells tab' }) }
  for (const s of state.slots) if (s.level <= state.level && subDef(s) && !subVal(s)) out.push({ kind: 'sub', slot: s.id, level: s.level, label: `${s.value}: choose a ${subDef(s).label.toLowerCase()} (L${s.level})`, where: 'Feats tab' })
  if (!state.ch.details.name) out.push({ kind: 'details', level: 1, label: 'Name your character', where: 'Details tab' })
  return out
})
