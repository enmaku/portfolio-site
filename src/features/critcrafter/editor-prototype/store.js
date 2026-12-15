// PROTOTYPE, THROWAWAY (wayfinder ticket "What does the desktop editor's layout and flow look like").
// Hand-fed, illustrative data and a toy engine. Not verified PF2e rules. In-memory only.
import { reactive, computed } from 'vue'

export const ABILS = ['Str', 'Dex', 'Con', 'Int', 'Wis', 'Cha']
export const SKILLS = ['Arcana', 'Athletics', 'Crafting', 'Medicine', 'Occultism', 'Society']
const BASE_TRAINED = { Arcana: 2, Crafting: 2, Society: 2 }

const T = (text, test) => ({ text, test })
export const CATALOG = {
  ancestry: [{ name: 'Human' }, { name: 'Elf' }, { name: 'Dwarf' }],
  heritage: [{ name: 'Versatile Human' }, { name: 'Skilled Human' }],
  background: [{ name: 'Scholar' }, { name: 'Acolyte' }],
  class: [{ name: 'Wizard' }, { name: 'Fighter' }, { name: 'Cleric' }],
  'ancestry-feat': [
    { name: 'Adapted Cantrip', fx: 'Adds a cantrip' },
    { name: 'Clever Improviser', fx: 'Untrained checks gain level-2' },
    { name: 'Natural Ambition', fx: 'Extra 1st-level class feat' },
  ],
  'class-feat': [
    { name: 'Reach Spell', fx: 'Metamagic' },
    { name: 'Conceal Spell', fx: 'Metamagic' },
    { name: 'Widen Spell', fx: 'Metamagic' },
    { name: 'Steady Spellcasting', fx: 'Reaction', pre: T('Level 4', (c) => c.level >= 4) },
    { name: 'Counterspell', fx: 'Reaction', pre: T('Prepared spellcaster', () => true) },
  ],
  'skill-feat': [
    { name: 'Assurance', fx: 'Fixed result', pre: T('Trained in a skill', () => true) },
    { name: 'Battle Medicine', fx: 'Heal in combat', pre: T('Trained in Medicine', (c) => c.rank('Medicine') >= 2) },
    { name: 'Dubious Knowledge', fx: 'Recall Knowledge', pre: T('Trained in a skill with Recall Knowledge', () => true) },
    { name: 'Hobnobber', fx: 'Gather Information', pre: T('Trained in Diplomacy', () => false) },
    { name: 'Student of the Canon', fx: 'Religion', pre: T('A deity grants you a boon', () => null) },
  ],
  'general-feat': [
    { name: 'Toughness', fx: '+1 max HP per level', hp: 1 },
    { name: 'Fleet', fx: '+5 ft Speed', speed: 5 },
    { name: 'Diehard', fx: 'Dying 4', pre: T('Toughness', (c) => c.has('Toughness')) },
  ],
}

function slot(id, level, kind, cat, label, extra = {}) {
  return { id, level, kind, cat, label, value: kind === 'boost' ? [] : null, imported: false, ack: false, ...extra }
}
function blankSlots(upTo) {
  const s = [
    slot('anc', 1, 'pick', 'ancestry', 'Ancestry'),
    slot('her', 1, 'pick', 'heritage', 'Heritage'),
    slot('bg', 1, 'pick', 'background', 'Background'),
    slot('cls', 1, 'pick', 'class', 'Class'),
    slot('b1', 1, 'boost', null, 'Level 1 ability boosts', { count: 7, distinct: false }),
    slot('af1', 1, 'feat', 'ancestry-feat', 'Ancestry feat'),
    slot('cf1', 1, 'feat', 'class-feat', 'Class feat'),
    slot('cf2', 2, 'feat', 'class-feat', 'Class feat'),
    slot('sf2', 2, 'feat', 'skill-feat', 'Skill feat'),
    slot('gf3', 3, 'feat', 'general-feat', 'General feat'),
    slot('si3', 3, 'skill', null, 'Skill increase'),
    slot('cf4', 4, 'feat', 'class-feat', 'Class feat'),
    slot('sf4', 4, 'feat', 'skill-feat', 'Skill feat'),
    slot('af5', 5, 'feat', 'ancestry-feat', 'Ancestry feat'),
    slot('b5', 5, 'boost', null, 'Level 5 ability boosts', { count: 4, distinct: true }),
    slot('si5', 5, 'skill', null, 'Skill increase'),
  ]
  return s.filter((x) => x.level <= upTo)
}
function fill(slots, vals, imported) {
  for (const [id, v] of Object.entries(vals)) {
    const s = slots.find((x) => x.id === id)
    if (s) { s.value = v; s.imported = imported }
  }
}

export const state = reactive({ preset: 'levelup', level: 5, slots: [], overrides: [], diffs: [], history: [], future: [] })

export function loadPreset(name) {
  state.preset = name
  state.overrides = []
  state.diffs = []
  state.history = []
  state.future = []
  if (name === 'new') {
    state.level = 1
    state.slots = blankSlots(1)
    return
  }
  state.level = 5
  state.slots = blankSlots(5)
  const upto4 = {
    anc: 'Human', her: 'Versatile Human', bg: 'Scholar', cls: 'Wizard',
    b1: ['Int', 'Int', 'Int', 'Int', 'Con', 'Dex', 'Wis'],
    af1: 'Adapted Cantrip', cf1: 'Reach Spell', cf2: 'Conceal Spell', sf2: 'Assurance',
    gf3: 'Toughness', si3: 'Arcana', cf4: 'Counterspell', sf4: 'Battle Medicine',
  }
  fill(state.slots, upto4, name === 'import')
  if (name === 'import') {
    fill(state.slots, { af5: 'Clever Improviser', b5: ['Int', 'Con', 'Dex', 'Wis'], si5: 'Medicine' }, true)
    const sf4 = state.slots.find((x) => x.id === 'sf4')
    sf4.value = 'Impulse Junkie (Rage of Elements)'
    sf4.unsupported = 'Impulse Junkie (Rage of Elements)'
    state.diffs = [
      { stat: 'Armor Class', engine: 17, exported: 18, note: 'Export has +1 item bonus the editor cannot find (unsupported entry or gear). Engine value is used.' },
      { stat: 'Max HP', engine: 41, exported: 41, note: 'Matches.' },
      { stat: 'Fortitude', engine: 10, exported: 9, note: 'Export omits a proficiency bump the rules grant at level 5. Rules win.' },
    ].filter((d) => d.engine !== d.exported)
    state.overrides = [{ stat: 'Armor Class', delta: 1, note: 'Ring of protection the editor could not identify' }]
  }
}

function snap() { return JSON.stringify({ s: state.slots.map((x) => [x.id, x.value, x.imported, x.ack]), o: state.overrides }) }
function restore(j) {
  const { s, o } = JSON.parse(j)
  for (const [id, v, imp, ack] of s) {
    const x = state.slots.find((y) => y.id === id)
    x.value = v; x.imported = imp; x.ack = ack
  }
  state.overrides = o
}
function commit(label) {
  state.history.push({ label, before: snap() })
  state.future = []
}
export function setPick(sl, v) { commit(`${sl.label}: ${v}`); sl.value = v; sl.imported = false; sl.ack = false; delete sl.unsupported }
export function toggleBoost(sl, a) {
  commit(`${sl.label}: ${a}`)
  const i = sl.value.indexOf(a)
  if (i >= 0) sl.value.splice(i, 1)
  else if (sl.value.length < sl.count) sl.value.push(a)
  sl.imported = false
}
export function clearSlot(sl) { commit(`${sl.label}: cleared`); sl.value = sl.kind === 'boost' ? [] : null; sl.imported = false; delete sl.unsupported }
export function ackSlot(sl) { commit(`${sl.label}: warning acknowledged`); sl.ack = true }
export function addOverride(o) { commit(`Override ${o.stat} ${o.delta >= 0 ? '+' : ''}${o.delta}`); state.overrides.push(o) }
export function removeOverride(i) { commit('Override removed'); state.overrides.splice(i, 1) }
export function undo() {
  const h = state.history.pop()
  if (!h) return
  state.future.push({ label: h.label, before: snap() })
  restore(h.before)
}
export function redo() {
  const f = state.future.pop()
  if (!f) return
  state.history.push({ label: f.label, before: snap() })
  restore(f.before)
}
export function revertTo(i) { while (state.history.length > i) undo() }

/* ---------- toy engine ---------- */
function scoreFor(a) {
  let s = 10
  const apply = (sl) => { for (const p of sl.value || []) if (p === a) s += s >= 18 ? 1 : 2 }
  for (const sl of state.slots) if (sl.kind === 'boost') apply(sl)
  return s
}
const mod = (s) => Math.floor((s - 10) / 2)
const sg = (n) => (n >= 0 ? `+${n}` : `${n}`)

export const engine = computed(() => {
  const L = state.level
  const scores = Object.fromEntries(ABILS.map((a) => [a, scoreFor(a)]))
  const feats = state.slots.filter((x) => x.kind === 'feat' && x.value).map((x) => x.value)
  const has = (n) => feats.includes(n)
  const rank = (sk) => (BASE_TRAINED[sk] || 0) + 2 * state.slots.filter((x) => x.kind === 'skill' && x.value === sk).length
  const ctx = { level: L, has, rank }
  const rows = []
  const add = (key, label, parts) => {
    const ov = state.overrides.filter((o) => o.stat === label)
    const lines = [...parts, ...ov.map((o) => ({ label: `Override${o.note ? ` (${o.note})` : ''}`, v: o.delta, override: true }))]
    rows.push({ key, label, value: lines.reduce((t, p) => t + p.v, 0), lines })
  }
  const con = mod(scores.Con)
  const toughness = has('Toughness') ? L : 0
  add('hp', 'Max HP', [
    { label: 'Ancestry', v: state.slots.find((x) => x.id === 'anc')?.value ? 8 : 0 },
    { label: `Class (6 + Con ${sg(con)}) x ${L}`, v: (6 + con) * L },
    ...(toughness ? [{ label: 'Toughness', v: toughness }] : []),
  ])
  add('ac', 'Armor Class', [
    { label: 'Base', v: 10 }, { label: 'Dex', v: mod(scores.Dex) }, { label: 'Level', v: L }, { label: 'Unarmored (trained)', v: 2 },
  ])
  add('fort', 'Fortitude', [{ label: 'Con', v: con }, { label: 'Level', v: L }, { label: 'Trained', v: 2 }])
  add('will', 'Will', [{ label: 'Wis', v: mod(scores.Wis) }, { label: 'Level', v: L }, { label: 'Expert', v: 4 }])
  const arc = rank('Arcana')
  add('arcana', 'Arcana', [{ label: 'Int', v: mod(scores.Int) }, { label: 'Level', v: arc ? L : 0 }, { label: `Rank ${arc}`, v: arc }])
  const med = rank('Medicine')
  add('med', 'Medicine', [{ label: 'Wis', v: mod(scores.Wis) }, { label: 'Level', v: med ? L : 0 }, { label: `Rank ${med}`, v: med }])
  add('spell', 'Spell DC', [{ label: 'Base', v: 10 }, { label: 'Int', v: mod(scores.Int) }, { label: 'Level', v: L }, { label: 'Trained', v: 2 }])
  return { scores, rows, ctx }
})

export function optionsFor(sl) {
  return (CATALOG[sl.cat] || []).map((o) => {
    let status = 'ok'
    if (o.pre) {
      const r = o.pre.test(engine.value.ctx)
      status = r === true ? 'met' : r === false ? 'unmet' : 'unchecked'
    }
    return { ...o, status }
  })
}
export function slotStatus(sl) {
  if (sl.unsupported) return 'unsupported'
  const empty = sl.kind === 'boost' ? sl.value.length < sl.count : !sl.value
  if (empty) return 'todo'
  if (sl.kind === 'feat') {
    const o = optionsFor(sl).find((x) => x.name === sl.value)
    if (o && (o.status === 'unmet' || o.status === 'unchecked') && !sl.ack) return o.status
  }
  return 'ok'
}
export function slotText(sl) {
  if (sl.kind === 'boost') return sl.value.length ? sl.value.join(' ') : ''
  return sl.value || ''
}
export const issues = computed(() => state.slots.filter((s) => ['unmet', 'unchecked'].includes(slotStatus(s))))
export const todos = computed(() => state.slots.filter((s) => slotStatus(s) === 'todo'))
export const STATUS_TEXT = {
  unmet: 'Prerequisite not met',
  unchecked: 'Prerequisite not checked',
  unsupported: 'Unsupported (kept as imported)',
  todo: 'Choose',
}
export function explain(sl) {
  const o = optionsFor(sl).find((x) => x.name === sl.value)
  if (!o?.pre) return ''
  return o.status === 'unmet'
    ? `Requires: ${o.pre.text}. You do not meet it. Allowed, flagged until acknowledged.`
    : `Requires: ${o.pre.text}. The editor cannot check this; confirm it yourself.`
}
