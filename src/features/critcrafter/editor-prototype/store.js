// PROTOTYPE, THROWAWAY (wayfinder ticket "What does the desktop editor's layout and flow look like").
// Hand-fed, illustrative data and a toy engine. Not verified PF2e rules. In-memory only.
import { reactive, computed } from 'vue'
import { resolveActive, linesFor, condColor } from '../conditions-prototype/conditions.js'
import { ANIMALS, INCREDIBLE, EIDOLON_TYPES, FA_BY } from '../pets-prototype/petData.js'

export const ABILS = ['Str', 'Dex', 'Con', 'Int', 'Wis', 'Cha']
export const SK = { Acrobatics: 'Dex', Arcana: 'Int', Athletics: 'Str', Crafting: 'Int', Deception: 'Cha', Diplomacy: 'Cha', Intimidation: 'Cha', Medicine: 'Wis', Nature: 'Wis', Occultism: 'Int', Performance: 'Cha', Religion: 'Wis', Society: 'Int', Stealth: 'Dex', Survival: 'Wis', Thievery: 'Dex' }
export const SKILLS = Object.keys(SK)
const BASE_TRAINED = { Arcana: 2, Crafting: 2, Society: 2 }
export const RANK_LETTER = { 0: 'U', 2: 'T', 4: 'E', 6: 'M', 8: 'L' }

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

export const state = reactive({ preset: 'levelup', level: 5, slots: [], overrides: [], diffs: [], history: [], future: [], picking: null, inspect: null, editing: null, hpCur: null, hpTemp: 0, hpDialog: false, gear: [], notice: '',
  // #666 conditions prototype: applied conditions per creature, pet HP, the 0 HP offer, hovered condition, HP dialog target.
  conds: { self: [], companion: [], eidolon: [], familiar: [] }, petHp: { companion: null, familiar: null }, offer: null, condHover: null, hpWho: 'self', condPicker: null, condFocus: 0, boardWho: 'self', condVariant: 'A', refTabReq: null, numStyle: 'fill',
  // #667: how a number with several conditions looks. E (cycle), soft, non-stacking counted, is the decision.
  multi: 'E', multiOpts: { losers: true, situational: false, tip: true, split: 'bands', ms: 1500, blend: 'soft' },
  // #663 pets prototype: each pet's build record (build data, on the Editor character) and the UI state of the variants.
  pets: {}, petVariant: 'A', petFocus: 'self', petChoice: null, petBuilder: null })

export function loadPreset(name) {
  state.preset = name
  state.gear = starterGear()
  state.overrides = []
  state.diffs = []
  state.history = []
  state.future = []
  state.picking = null
  state.inspect = null
  state.conds = { self: [], companion: [], eidolon: [], familiar: [] }
  state.petHp = { companion: null, familiar: null }
  state.pets = petPreset(name)
  state.petFocus = 'self'
  state.petChoice = null
  state.petBuilder = null
  state.hpCur = null
  state.hpTemp = 0
  state.offer = null
  if (name === 'new') {
    state.level = 1
    state.slots = blankSlots(5)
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
      { stat: 'Armor Class', engine: 19, exported: 20, note: 'Pathbuilder has a +1 item bonus the editor cannot identify. Engine value used; a +1 custom modifier on AC carries it.' },
      { stat: 'Max HP', engine: 53, exported: 53, note: 'Matches.' },
      { stat: 'Fortitude', engine: 9, exported: 8, note: 'Pathbuilder omits a bump the rules grant at level 5. Rules win.' },
    ].filter((d) => d.engine !== d.exported)
    state.overrides = [{ stat: 'Armor Class', delta: 1 }]
  }
}

// #666: play actions (conditions, HP, rests) share the undo stack with edits (#661), so the snapshot carries them.
function snap() { return JSON.stringify({ s: state.slots.map((x) => [x.id, x.value, x.imported, x.ack]), o: state.overrides, c: state.conds, h: [state.hpCur, state.hpTemp, state.petHp], p: state.pets }) }
function restore(j) {
  const { s, o, c, h, p } = JSON.parse(j)
  state.conds = c; [state.hpCur, state.hpTemp, state.petHp] = h; state.pets = p
  for (const [id, v, imp, ack] of s) {
    const x = state.slots.find((y) => y.id === id)
    x.value = v; x.imported = imp; x.ack = ack
  }
  state.overrides = o
}
export function commit(label) {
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
export function editMod(key) { state.editing = key }
// One arbitrary modifier per stat (replaces any earlier one); 0 removes it.
export function setModifier(stat, delta) {
  commit(delta ? `${stat} modifier ${delta >= 0 ? '+' : ''}${delta}` : `${stat} modifier removed`)
  state.overrides = state.overrides.filter((o) => o.stat !== stat)
  if (delta) state.overrides.push({ stat, delta })
}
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
const mod = (s) => Math.floor((s - 10) / 2)
const sg = (n) => (n >= 0 ? `+${n}` : `${n}`)
export const fmt = sg
// #663: up to 20 so pet advancement (mature at 4, incredible at 8, specialized at 14) can be seen; the toy character has no slots past 5.
export function setLevel(n) { state.level = Math.max(1, Math.min(20, n)) }
export function setBoosts(sl, arr) { commit(`${sl.label}: ${arr.join(' ')}`); sl.value = [...arr]; sl.imported = false }
export function inspect(key) { state.inspect = key }
const activeSlots = () => state.slots.filter((x) => x.level <= state.level)

const WEAPONS = [
  { name: 'Staff', die: '1d4', type: 'B', traits: ['two-hand d8'], abil: 'Str', melee: true },
  { name: 'Dagger', die: '1d4', type: 'P', traits: ['agile', 'finesse', 'thrown 10 ft'], abil: 'Dex', melee: true, finesse: true },
  { name: 'Light crossbow', die: '1d8', type: 'P', traits: ['range 120 ft', 'reload 1'], abil: 'Dex', melee: false },
]
// Held / equipped / raised, ported from the mobile viewer's gear rules (two hands, one body armor, one shield).
export const starterGear = () => [
  { name: 'Staff', kind: 'weapon', on: true, grip: 2, versatile: true, base: 1, widen: 2, widenNote: 'two-hand d8' },
  { name: 'Dagger', kind: 'weapon', on: false, grip: 1 },
  { name: 'Light crossbow', kind: 'weapon', on: false, grip: 2 },
  { name: "Explorer's clothing", kind: 'armor', on: true, ac: 0, trained: true },
  { name: 'Leather armor', kind: 'armor', on: false, ac: 1, trained: false, sub: 'Dex cap +4 · untrained for wizards' },
  { name: 'Steel Shield', kind: 'shield', on: false, raised: false, ac: 2, hardness: 5, hp: 20, maxHp: 20, bt: 10 },
  { name: 'Buckler', kind: 'shield', buckler: true, on: false, raised: false, ac: 1, hardness: 3, hp: 20, maxHp: 20, bt: 10 },
]
export const MAX_HANDS = 2
const heldWeapons = () => state.gear.filter((g) => g.kind === 'weapon' && g.on)
const shieldNow = () => state.gear.find((g) => g.kind === 'shield' && g.on)
export const shieldHands = (g) => (!g || !g.on ? 0 : g.buckler ? (g.raised ? 1 : 0) : 1)
export const handsInUse = () => heldWeapons().reduce((n, g) => n + g.grip, 0) + shieldHands(shieldNow())
const released = (names) => { if (names.length) state.notice = `Hands full: put away ${names.join(', ')}` }
function enforceHands(g) {
  const dropped = []
  for (const w of heldWeapons().filter((x) => x !== g)) { if (handsInUse() <= MAX_HANDS) break; w.on = false; dropped.push(w.name) }
  const sh = shieldNow()
  if (handsInUse() > MAX_HANDS && sh) { if (sh.buckler) sh.raised = false; else { sh.on = false; sh.raised = false } dropped.push(sh.name + (sh.buckler ? ' (lowered)' : '')) }
  released(dropped)
}
function fitShield() {
  const dropped = []
  for (const w of heldWeapons()) { if (handsInUse() <= MAX_HANDS) break; w.on = false; dropped.push(w.name) }
  released(dropped)
}
export function toggleGrip(g) { g.grip = g.grip === 1 ? 2 : 1; if (g.on) enforceHands(g) }
export function toggleEquip(g) {
  if (g.kind === 'weapon') { g.on = !g.on; if (g.on) enforceHands(g); return }
  if (g.kind === 'armor' && !g.on) state.gear.filter((a) => a.kind === 'armor').forEach((a) => (a.on = false))
  if (g.kind === 'shield') { const was = g.on; state.gear.filter((a) => a.kind === 'shield').forEach((a) => { a.on = false; a.raised = false }); g.on = !was; if (g.on) fitShield(); return }
  if (g.kind === 'armor' && g.on) return // always wearing something: clothing is the fallback
  g.on = !g.on
}
export function toggleRaise(g) { if (!g.on) return; g.raised = !g.raised; if (g.raised) fitShield() }

// #663: the pets this toy character owns, by preset. Who grants each pet is fixed toy text (in the real editor: the feat or
// class feature that grants it). The imported character's companion and familiar arrive marked imported.
export function petPreset(name) {
  if (name === 'new') return {}
  const imp = name === 'import'
  return {
    companion: { name: 'Ashfang', animal: 'Wolf', incredible: imp ? 'Nimble' : null, spec: null, imported: imp, barding: false },
    familiar: { name: 'Whiskers', form: 'Cat', abilities: ['Darkvision', 'Skilled', 'Cantrip Connection'], skilled: imp ? null : 'Stealth', fastSpeed: null, resist: [], imported: imp },
    eidolon: { name: '', type: 'Dragon', preset: 'Brazen', boosts: { 5: imp ? ['Str', 'Dex', 'Con', 'Wis'] : null, 10: null, 15: null, 20: null }, evolutions: ['Glider Form'], imported: imp },
    ...(imp ? { follower: { name: 'Brannoc', type: null, unsupported: 'Captain Dedication (Battlecry!)', tier: 'Novice' } } : {}),
  }
}
// Kept for condActions' imports: the creatures that have their own stats and conditions (a follower has neither).
export const PETS = [{ id: 'companion' }, { id: 'familiar' }, { id: 'eidolon' }]
export const petName = (id) => {
  const p = state.pets[id]
  if (!p) return id
  return p.name || { companion: 'Animal companion', familiar: 'Familiar', eidolon: 'Eidolon', follower: 'Follower' }[id]
}
const SPELLS = {
  cantrips: ['Shield', 'Electric Arc', 'Detect Magic', 'Prestidigitation', 'Telekinetic Projectile'],
  ranks: { 1: ['Magic Missile', 'Grease', 'Sure Strike'], 2: ['Mirror Image', 'Invisibility', 'Web'], 3: ['Fireball', 'Haste'] },
  slots: { 1: 3, 2: 3, 3: 2 },
}
const GEAR = [['Spellbook', 1, '1'], ['Staff', 1, '1'], ['Dagger', 1, 'L'], ['Light crossbow', 1, '1'], ['Backpack', 1, '—'], ['Rations (week)', 1, '1'], ['Lesser healing potion', 2, 'L']]
const BASIC_ACTIONS = ['Stride', 'Strike', 'Step', 'Interact', 'Seek', 'Raise a Shield', 'Aid', 'Recall Knowledge']
const FEAT_ACTS = { 'Reach Spell': '1', 'Conceal Spell': '1', 'Widen Spell': '1', Counterspell: 'R', 'Steady Spellcasting': 'R', 'Battle Medicine': '1' }

export const engine = computed(() => {
  const L = state.level
  const act = activeSlots()
  const scoreFor = (a) => {
    let s = 10
    for (const sl of act) if (sl.kind === 'boost') for (const p of sl.value || []) if (p === a) s += s >= 18 ? 1 : 2
    return s
  }
  const scores = Object.fromEntries(ABILS.map((a) => [a, scoreFor(a)]))
  const mods = Object.fromEntries(ABILS.map((a) => [a, mod(scores[a])]))
  const feats = act.filter((x) => x.kind === 'feat' && x.value).map((x) => x.value)
  const has = (n) => feats.includes(n)
  const rank = (sk) => (BASE_TRAINED[sk] || 0) + 2 * act.filter((x) => x.kind === 'skill' && x.value === sk).length
  const ctx = { level: L, has, rank }
  const rows = []
  const byKey = {}
  const activeBy = Object.fromEntries(['self', 'companion', 'eidolon', 'familiar'].map((w) => [w, resolveActive(state.conds[w] || [])]))
  // `target` (#666): what kind of number this is, so conditions know whether they apply. `who`: whose conditions.
  const add = (key, label, parts, extra = {}, target = null, who = 'self', ctx = { level: L }) => {
    const ov = who === 'self' ? state.overrides.filter((o) => o.stat === label) : []
    const cl = target ? linesFor(target, activeBy[who], ctx) : { winners: [], losers: [], situational: [], delta: 0 }
    const lines = [...parts, ...ov.map((o) => ({ label: 'Custom modifier', v: o.delta, override: true })),
      ...cl.winners.map((w) => ({ label: w.label, v: w.amount, type: w.type, cond: w.cond, roots: w.roots, color: condColor({ id: w.cond }) })),
      ...cl.losers.map((w) => ({ label: w.label, v: w.amount, type: w.type, cond: w.cond, roots: w.roots, struck: true, note: `doesn't stack with ${w.beatenBy}` }))]
    // Colour of the number: the condition with the biggest winning line. PLACEHOLDER for several conditions on one
    // number; how those should look is the next prototype round.
    const top = [...cl.winners].sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount))[0]
    const condColorOf = top ? condColor({ id: top.cond }) : null
    const condTopId = top ? top.cond : null
    const condCount = new Set(cl.winners.map((w) => w.cond)).size
    const condIds = new Set([...cl.winners, ...cl.losers, ...cl.situational].flatMap((x) => x.roots))
    const row = { key, label, value: lines.filter((l) => !l.struck).reduce((t, p) => t + p.v, 0), lines, situational: cl.situational, condDelta: cl.delta, condIds, condColor: condColorOf, condTopId, condCount, target, who, flat: !!target && ['ac', 'dc', 'maxhp', 'speed'].includes(target.kind), ...extra }
    rows.push(row); byKey[key] = row
    return row
  }
  const tg = (kind, abil, ...tags) => ({ kind, abil, tags })
  const hasAnc = state.slots.find((x) => x.id === 'anc')?.value
  const toughness = has('Toughness') ? L : 0
  add('hp', 'Max HP', [
    { label: 'Ancestry', v: hasAnc ? 8 : 0 },
    { label: `Class (6 + Con ${sg(mods.Con)}) x ${L}`, v: (6 + mods.Con) * L },
    ...(toughness ? [{ label: 'Toughness', v: toughness }] : []),
  ], {}, tg('maxhp', null))
  add('speed', 'Speed', [{ label: 'Human', v: 25 }], {}, tg('speed', null))
  {
    const body = state.gear.find((g) => g.kind === 'armor' && g.on)
    const sh = state.gear.find((g) => g.kind === 'shield' && g.on && g.raised)
    const worn = body && body.ac ? body : null
    const trained = !worn || worn.trained
    const parts = [{ label: 'Base', v: 10 }, { label: 'Dex', v: worn ? Math.min(mods.Dex, 4) : mods.Dex }, { label: 'Level', v: trained ? L : 0 }, { label: worn ? (trained ? `${worn.name} (trained)` : `${worn.name} (untrained)`) : 'Unarmored (trained)', v: trained ? 2 : 0 }]
    if (worn) parts.push({ label: 'Armor item bonus', v: worn.ac })
    if (sh) parts.push({ label: `${sh.name} raised`, v: sh.ac })
    add('ac', 'Armor Class', parts, {}, tg('ac', 'dex'))
  }
  add('fort', 'Fortitude', [{ label: 'Con', v: mods.Con }, { label: 'Level', v: L }, { label: 'Trained', v: 2 }], { rank: 2 }, tg('check', 'con', 'save', 'fortitude'))
  add('ref', 'Reflex', [{ label: 'Dex', v: mods.Dex }, { label: 'Level', v: L }, { label: 'Trained', v: 2 }], { rank: 2 }, tg('check', 'dex', 'save', 'reflex'))
  add('will', 'Will', [{ label: 'Wis', v: mods.Wis }, { label: 'Level', v: L }, { label: 'Expert', v: 4 }], { rank: 4 }, tg('check', 'wis', 'save', 'will'))
  add('perc', 'Perception', [{ label: 'Wis', v: mods.Wis }, { label: 'Level', v: L }, { label: 'Trained', v: 2 }], { rank: 2 }, tg('check', 'wis', 'perception'))
  add('init', 'Initiative', [{ label: 'Perception', v: mods.Wis + L + 2 }], {}, tg('check', 'wis', 'initiative'))
  add('spelldc', 'Spell DC', [{ label: 'Base', v: 10 }, { label: 'Int', v: mods.Int }, { label: 'Level', v: L }, { label: 'Trained', v: 2 }], { rank: 2 }, tg('dc', 'int', 'spell'))
  add('spellatk', 'Spell attack', [{ label: 'Int', v: mods.Int }, { label: 'Level', v: L }, { label: 'Trained', v: 2 }], { rank: 2 }, tg('check', 'int', 'spell', 'attack'))
  add('classdc', 'Class DC', [{ label: 'Base', v: 10 }, { label: 'Int', v: mods.Int }, { label: 'Level', v: L }, { label: 'Trained', v: 2 }], { rank: 2 }, tg('dc', 'int', 'classdc'))
  const skills = SKILLS.map((name) => {
    const r = rank(name)
    const row = add('sk:' + name, name, [{ label: SK[name], v: mods[SK[name]] }, { label: 'Level', v: r ? L : 0 }, { label: `Rank ${RANK_LETTER[r]}`, v: r }], { rank: r, abil: SK[name] }, tg('check', SK[name].toLowerCase(), 'skill', name.toLowerCase()))
    return row
  })
  const weapons = WEAPONS.map((w) => {
    const item = state.gear.find((g) => g.name === w.name)
    const a = w.finesse ? Math.max(mods.Str, mods.Dex) : mods[w.abil]
    const useAbil = w.finesse ? (mods.Dex >= mods.Str ? 'Dex' : 'Str') : w.abil
    const r = add('w:' + w.name, `${w.name} Strike`, [{ label: useAbil, v: a }, { label: 'Level', v: L }, { label: 'Trained', v: 2 }], {}, tg('check', useAbil.toLowerCase(), 'attack', w.melee ? 'melee' : 'ranged'))
    const atk = r.value
    const enf = activeBy.self.find((c) => c.id === 'enfeebled' && !c.suppressedBy)
    const dmgBonus = (w.melee ? mods.Str : 0) - (enf && w.melee ? enf.value : 0)
    const die = w.name === 'Staff' && item?.grip === 2 ? '1d8' : w.die
    return { ...w, item, atk, key: 'w:' + w.name, dmg: `${die}${dmgBonus ? sg(dmgBonus) : ''} ${w.type}`, lines: r.lines }
  })
  const featList = act.filter((x) => x.kind === 'feat').map((x) => ({ slot: x, name: x.value, cat: x.cat, level: x.level, act: FEAT_ACTS[x.value] || null }))
  // #663 toy pets from their build records. Made-up advancement numbers; the shape (Breakdown lines named after the
  // choice that gave them) is the point.
  const pets = []
  const P = state.pets
  const lineIf = (cond, label, v) => (cond && v ? [{ label, v }] : [])
  const stat = (who, name, k, label, parts, target) => add(`pet:${who}:${k}`, `${name} ${label}`, parts, {}, target, who, { level: L, sharedHp: who === 'eidolon' })
  if (P.companion) {
    const c = P.companion; const a = ANIMALS[c.animal] || ANIMALS.Wolf; const nm = petName('companion')
    const mature = L >= 4; const inc = L >= 8 && c.incredible ? INCREDIBLE[c.incredible] : null; const spec = L >= 14 && c.spec
    const m = (k) => a[k] + (mature ? 1 : 0) + (inc?.[k] || 0)
    const hp = stat('companion', nm, 'hp', 'max HP', [{ label: `${c.animal} (ancestry HP)`, v: a.hp }, { label: `(6 + Con ${sg(m('con'))}) × level ${L}`, v: (6 + m('con')) * L }], tg('maxhp', null))
    const st = {
      ac: stat('companion', nm, 'ac', 'AC', [{ label: 'Base', v: 10 }, { label: 'Dex', v: m('dex') }, { label: 'Level', v: L }, { label: 'Trained', v: 2 }, ...lineIf(inc, c.incredible, inc?.ac), ...lineIf(c.barding, 'Barding', 1)], tg('ac', 'dex')),
      fort: stat('companion', nm, 'fort', 'Fortitude', [{ label: 'Con', v: m('con') }, { label: 'Level', v: L }, { label: mature ? 'Expert (Mature)' : 'Trained', v: mature ? 4 : 2 }], tg('check', 'con', 'save', 'fortitude')),
      ref: stat('companion', nm, 'ref', 'Reflex', [{ label: 'Dex', v: m('dex') }, { label: 'Level', v: L }, { label: mature ? 'Expert (Mature)' : 'Trained', v: mature ? 4 : 2 }], tg('check', 'dex', 'save', 'reflex')),
      will: stat('companion', nm, 'will', 'Will', [{ label: 'Wis', v: m('wis') }, { label: 'Level', v: L }, { label: mature ? 'Expert (Mature)' : 'Trained', v: mature ? 4 : 2 }], tg('check', 'wis', 'save', 'will')),
      perc: stat('companion', nm, 'perc', 'Perception', [{ label: 'Wis', v: m('wis') }, { label: 'Level', v: L }, { label: mature ? 'Expert (Mature)' : 'Trained', v: mature ? 4 : 2 }], tg('check', 'wis', 'perception')),
      atk: stat('companion', nm, 'atk', a.attack, [{ label: 'Str', v: m('str') }, { label: 'Level', v: L }, { label: 'Trained', v: 2 }], tg('check', 'str', 'attack', 'melee')),
    }
    const dice = (mature ? 2 : 1) + (L >= 14 ? 1 : 0)
    const die = a.die + (inc?.dmg || 0)
    pets.push({ id: 'companion', name: nm, kind: 'Animal companion', sub: `${L >= 8 && c.incredible ? c.incredible : mature ? 'Mature' : 'Young'} ${c.animal}${spec ? ' · ' + c.spec : ''}`, hp, st, attack: a.attack, dmg: `${dice}d${die}+${m('str')} ${a.type}`,
      speed: `${a.speed + (spec === 'Racer' ? 10 : 0)} ft${a.fly ? ', fly ' + a.fly + ' ft' : ''}${a.climb ? ', climb ' + a.climb + ' ft' : ''}${a.swim ? ', swim ' + a.swim + ' ft' : ''}`,
      size: mature ? (a.size === 'Small' ? 'Medium' : 'Large') : a.size, senses: a.senses, mods: { Str: m('str'), Dex: m('dex'), Con: m('con'), Wis: m('wis') },
      abilities: [['Support benefit', a.support], ...(L >= 8 && c.incredible ? [['Advanced maneuver: ' + a.maneuver, 'A two-action special attack (toy).'], [c.incredible, INCREDIBLE[c.incredible].text]] : []), ...(spec ? [[c.spec, 'Specialization (toy).']] : [])] })
  }
  if (P.familiar) {
    const f = P.familiar; const nm = petName('familiar'); const has = (n) => f.abilities.includes(n)
    const castMod = mods.Int
    const hp = stat('familiar', nm, 'hp', 'max HP', [{ label: `5 × level ${L}`, v: 5 * L }, ...lineIf(has('Tough'), 'Tough (2 × level)', 2 * L)], tg('maxhp', null))
    const st = {
      ac: stat('familiar', nm, 'ac', 'AC', [{ label: "Ysolde's AC", v: byKey.ac.value }], tg('ac', 'dex')),
      fort: stat('familiar', nm, 'fort', 'Fortitude', [{ label: "Ysolde's Fortitude", v: byKey.fort.value }], tg('check', 'con', 'save', 'fortitude')),
      ref: stat('familiar', nm, 'ref', 'Reflex', [{ label: "Ysolde's Reflex", v: byKey.ref.value }], tg('check', 'dex', 'save', 'reflex')),
      will: stat('familiar', nm, 'will', 'Will', [{ label: "Ysolde's Will", v: byKey.will.value }], tg('check', 'wis', 'save', 'will')),
      perc: stat('familiar', nm, 'perc', 'Perception', [{ label: 'Level', v: L }, { label: 'Int (casting attribute)', v: castMod }], tg('check', 'wis', 'perception')),
      atk: stat('familiar', nm, 'atk', 'Stealth', [{ label: 'Level', v: L }, { label: 'Int (casting attribute)', v: castMod }], tg('check', 'dex', 'skill', 'stealth')),
    }
    const speeds = [['land', 25], ...(has('Flier') ? [['fly', 25]] : []), ...(has('Climber') ? [['climb', 25]] : []), ...(has('Amphibious') ? [['swim', 25]] : [])]
    const fast = has('Fast Movement') ? (f.fastSpeed || (speeds.length === 1 ? 'land' : null)) : null
    pets.push({ id: 'familiar', name: nm, kind: 'Familiar', sub: f.form, hp, st, attack: 'Stealth', speed: speeds.map(([k, v]) => `${k === 'land' ? '' : k + ' '}${k === fast ? 40 : v} ft`).join(', '), size: 'Tiny', senses: 'low-light vision' + (has('Darkvision') ? ', darkvision' : ''),
      skilled: has('Skilled') ? f.skilled : null, abilities: f.abilities.map((n) => [n, FA_BY[n]?.fx || '']) })
  }
  if (P.eidolon) {
    const e = P.eidolon; const t = EIDOLON_TYPES[e.type] || EIDOLON_TYPES.Dragon; const pr = t.presets[e.preset] || Object.values(t.presets)[0]; const nm = petName('eidolon')
    const bump = (k) => [5, 10, 15, 20].filter((lv) => lv <= L && (e.boosts[lv] || []).includes(k)).length
    const m = { Str: pr.str + bump('Str'), Dex: pr.dex + bump('Dex'), Con: pr.con + bump('Con'), Wis: 1 + bump('Wis') }
    const boostLine = (k) => (bump(k) ? [{ label: `Boosts (${[5, 10, 15, 20].filter((lv) => lv <= L && (e.boosts[lv] || []).includes(k)).join(', ')})`, v: bump(k) }] : [])
    const st = {
      ac: stat('eidolon', nm, 'ac', 'AC', [{ label: 'Base', v: 10 }, { label: `Dex (${e.preset})`, v: pr.dex }, ...boostLine('Dex'), { label: 'Level', v: L }, { label: 'Trained', v: 2 }, { label: `${e.preset} armor`, v: pr.ac }], tg('ac', 'dex')),
      fort: stat('eidolon', nm, 'fort', 'Fortitude', [{ label: 'Con', v: m.Con }, { label: 'Level', v: L }, { label: 'Expert', v: 4 }], tg('check', 'con', 'save', 'fortitude')),
      ref: stat('eidolon', nm, 'ref', 'Reflex', [{ label: 'Dex', v: m.Dex }, { label: 'Level', v: L }, { label: 'Trained', v: 2 }], tg('check', 'dex', 'save', 'reflex')),
      will: stat('eidolon', nm, 'will', 'Will', [{ label: 'Wis', v: m.Wis }, { label: 'Level', v: L }, { label: 'Expert', v: 4 }], tg('check', 'wis', 'save', 'will')),
      perc: stat('eidolon', nm, 'perc', 'Perception', [{ label: 'Wis', v: m.Wis }, { label: 'Level', v: L }, { label: 'Trained', v: 2 }], tg('check', 'wis', 'perception')),
      atk: stat('eidolon', nm, 'atk', t.attack, [{ label: `Str (${e.preset})`, v: pr.str }, ...boostLine('Str'), { label: 'Level', v: L }, { label: L >= 5 ? 'Expert' : 'Trained', v: L >= 5 ? 4 : 2 }], tg('check', 'str', 'attack', 'melee')),
    }
    pets.push({ id: 'eidolon', name: nm, kind: 'Eidolon', sub: `${e.type} · ${e.preset}`, sharedHp: true, hp: byKey.hp, st, attack: t.attack, dmg: `${L >= 7 ? 2 : 1}d8+${m.Str} P`, speed: '25 ft', size: 'Medium', senses: 'darkvision',
      mods: m, abilities: [[e.type + ' eidolon', t.text], ...e.evolutions.map((n) => [n, 'Evolution feat (toy).'])] })
  }
  if (P.follower) pets.push({ id: 'follower', name: petName('follower'), kind: 'Follower', sub: P.follower.type ? `${P.follower.tier} ${P.follower.type}` : P.follower.tier, unsupported: P.follower.unsupported, abilities: [] })
  return { scores, mods, rows, byKey, skills, weapons, ctx, spells: SPELLS, gear: GEAR, basic: BASIC_ACTIONS, featList, L, pets, activeBy }
})

export function optionsFor(sl, cat) {
  const pool = cat === 'all' ? Object.entries(CATALOG).filter(([k]) => k.endsWith('feat')).flatMap(([, v]) => v) : CATALOG[sl.cat] || []
  return pool.map((o) => {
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
    const o = optionsFor(sl, 'all').find((x) => x.name === sl.value)
    if (o && (o.status === 'unmet' || o.status === 'unchecked') && !sl.ack) return o.status
  }
  return 'ok'
}
export function slotText(sl) { return sl.kind === 'boost' ? (sl.value.length ? sl.value.join(' ') : '') : sl.value || '' }
export const issues = computed(() => activeSlots().filter((s) => ['unmet', 'unchecked'].includes(slotStatus(s))))
export const todos = computed(() => activeSlots().filter((s) => slotStatus(s) === 'todo'))
export const STATUS_TEXT = { unmet: 'Prerequisite not met', unchecked: 'Prerequisite not checked', unsupported: 'Unsupported (kept as imported)', todo: 'Choose' }
export function explain(sl) {
  const o = optionsFor(sl, 'all').find((x) => x.name === sl.value)
  if (!o?.pre) return ''
  return o.status === 'unmet'
    ? `Requires: ${o.pre.text}. You do not meet it. Allowed, flagged until acknowledged.`
    : `Requires: ${o.pre.text}. The editor cannot check this; confirm it yourself.`
}

// HP tracking, mirroring the mobile viewer: damage hits temp first, temp HP does not stack (highest wins), rests apply immediately.
export const maxHp = () => engine.value.byKey.hp.value
export const curHp = () => (state.hpCur == null ? maxHp() : Math.min(state.hpCur, maxHp()))
export function hpDamage(n) { let r = n; const t = Math.min(state.hpTemp, r); state.hpTemp -= t; r -= t; state.hpCur = Math.max(0, curHp() - r) }
export function hpHeal(n) { state.hpCur = Math.min(maxHp(), curHp() + n) }
export function hpSetTemp(n) { state.hpTemp = Math.max(state.hpTemp, n) }
export const RESTS = [
  { kind: 'refocus', label: 'Refocus', icon: 'self_improvement', text: 'Spend 10 minutes: regain 1 focus point.' },
  { kind: '8h', label: '8 h', icon: 'bedtime', text: 'Regain Con modifier (minimum 1) × level HP, refill spell slots and focus, clear temp HP.' },
  { kind: '24h', label: '24 h', icon: 'hotel', text: 'Regain twice that HP, refill spell slots and focus, clear temp HP.' },
  { kind: 'extended', label: 'Extended', icon: 'night_shelter', text: 'A week of downtime: full HP, refill spell slots and focus, clear temp HP.' },
]
import { spellsRest } from './spells.js'
export function doRest(kind) {
  spellsRest(kind)
  const per = Math.max(1, engine.value.mods.Con) * state.level
  if (kind === '8h') { hpHeal(per); state.hpTemp = 0 }
  else if (kind === '24h') { hpHeal(2 * per); state.hpTemp = 0 }
  else if (kind === 'extended') { state.hpCur = maxHp(); state.hpTemp = 0 }
}
