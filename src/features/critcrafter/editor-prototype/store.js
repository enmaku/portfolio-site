// PROTOTYPE, THROWAWAY (wayfinder ticket "What does the desktop editor's layout and flow look like").
// Hand-fed, illustrative data and a toy engine. Not verified PF2e rules. In-memory only.
import { reactive, computed } from 'vue'
import { resolveActive, linesFor, condColor } from '../conditions-prototype/conditions.js'
import { ANIMALS, INCREDIBLE, EIDOLON_TYPES, FA_BY } from '../pets-prototype/petData.js'
// #668 gear: catalogue, runes and ABP table. The inventory model (gear-prototype/gear.js) registers itself in `hooks`.
import { ITEM, RUNES, abpAt } from '../gear-prototype/gearData.js'
// #673 rune editing: only active runes count (dormant and outranked ones are listed struck through in the Breakdown).
import { propStatus, activeProps, statusNote, resistances, fundName } from '../runes-prototype/runeRules.js'
export const hooks = { inventory: null }

export const ABILS = ['Str', 'Dex', 'Con', 'Int', 'Wis', 'Cha']
export const SK = { Acrobatics: 'Dex', Arcana: 'Int', Athletics: 'Str', Crafting: 'Int', Deception: 'Cha', Diplomacy: 'Cha', Intimidation: 'Cha', Medicine: 'Wis', Nature: 'Wis', Occultism: 'Int', Performance: 'Cha', Religion: 'Wis', Society: 'Int', Stealth: 'Dex', Survival: 'Wis', Thievery: 'Dex' }
export const SKILLS = Object.keys(SK)
export const RANK_LETTER = { 0: 'U', 2: 'T', 4: 'E', 6: 'M', 8: 'L' }

// #664: the slot progression, catalogue, prerequisite checks and change pipeline live in the level-up prototype.
import { lv, progression, syncGrants, valAt, analysis, statusOf, candidates, scoresAt, whoAt, skillsAt, requestChange, clearPick, ackPick, changeLevel, startGuide, flagged, open } from '../levelup-prototype/build.js'
import { tally, summary } from '../levelup-prototype/boosts.js'
import { choiceText } from '../choices-prototype/choiceText.js'
import { levelLines, isDormant } from '../variants-prototype/variants.js' // #675
// A nickname (#668) replaces the item's name wherever it is shown; the item itself, and its real name, stay as they are.
export function shown(g) { return g.nick || g.name }
function fill(slots, vals, imported) {
  for (const [id, v] of Object.entries(vals)) {
    const s = slots.find((x) => x.id === id)
    if (s) { s.value = v; s.imported = imported }
  }
}

export const state = reactive({ preset: 'levelup', level: 5, slots: [], overrides: [], diffs: [], history: [], future: [], picking: null, inspect: null, editing: null, hpCur: null, hpTemp: 0, hpDialog: false, gear: [], money: { pp: 0, gp: 0, sp: 0, cp: 0 }, abp: false, notice: '',
  // #668: the settings panel (cog, top right) and the variant rules not built yet (placeholders; ABP is state.abp)
  // options: editor preferences, not game rules and not per character (attachSpells: "Attach spells" on any Gear item)
  options: { attachSpells: false },
  settingsOpen: false, variants: { freeArchetype: false, ancestryParagon: false, pwl: false, weightlessCoins: false, noBulk: false },
  // #666 conditions prototype: applied conditions per creature, pet HP, the 0 HP offer, hovered condition, HP dialog target.
  conds: { self: [], companion: [], eidolon: [], familiar: [] }, petHp: { companion: null, familiar: null }, offer: null, condHover: null, hpWho: 'self', condPicker: null, condFocus: 0, boardWho: 'self', condVariant: 'A', refTabReq: null, numStyle: 'fill',
  // #667: how a number with several conditions looks. E (cycle), soft, non-stacking counted, is the decision.
  multi: 'E', multiOpts: { losers: true, situational: false, tip: true, split: 'bands', ms: 1500, blend: 'soft' },
  // #663 pets prototype: each pet's build record (build data, on the Editor character) and the UI state of the variants.
  pets: {}, petVariant: 'A', petFocus: 'self', petChoice: null, petBuilder: null,
  // #664: true while a guided level-up runs, so its picks don't each make an undo entry (the whole level-up is one).
  batching: false, batchLabels: [],
  // #669 choices prototype: feat sub-choices, spells learned per level, lores, character details (choices-prototype/choices.js)
  ch: null })

export function loadPreset(name) {
  state.preset = name
  { const inv = hooks.inventory ? hooks.inventory(name) : { items: starterGear(), money: state.money }; state.gear = inv.items; state.money = inv.money; state.abp = false }
  state.overrides = []
  state.variants = { freeArchetype: false, ancestryParagon: false, pwl: false, weightlessCoins: false, noBulk: false }; state.variantsFromImport = [] // #675; #673 Bulk house rules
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
  lv.guide = null; lv.ripple = null; lv.broke = null; lv.fresh = null; lv.focus = null; state.batching = false
  state.slots = progression()
  syncGrants()
  if (name === 'new') {
    state.level = 1
    return
  }
  state.level = 5
  // #664: si3 trains Medicine, so Battle Medicine (L4) and the Medic chain planned at 6 and 8 hold until it changes.
  const imp = name === 'import'
  fill(state.slots, { anc: 'Human', her: 'Versatile Human', bg: 'Scholar', cls: 'Wizard', b1: { anc: ['Int', 'Con'], bg: ['Int'], bgFree: ['Dex'], free: ['Int', 'Con', 'Dex', 'Wis'] } }, imp)
  syncGrants()
  fill(state.slots, {
    'cls:school': 'Civic Wizardry', 'cls:thesis': 'Improved Familiar Attunement', 'sk:bg': ['Occultism'],
    train: ['Crafting', 'Society', 'Nature', 'Religion', 'Stealth', 'Diplomacy'], lang: ['Draconic', 'Elven', 'Dwarven', 'Fey', 'Jotun'],
    af1: imp ? 'Adapted Cantrip' : 'Natural Ambition', cf2: 'Conceal Spell', sf2: 'Dubious Knowledge',
    gf3: 'Toughness', si3: 'Medicine', cf4: 'Counterspell', sf4: 'Battle Medicine',
  }, imp)
  syncGrants()
  fill(state.slots, { 'g:af1': 'Reach Spell', 'g:her': 'Fleet' }, imp)
  // Planned ahead (levels 6 to 8), so levelling and chains have something to show.
  if (name === 'levelup') fill(state.slots, { cf6: 'Medic Dedication', sf6: 'Ward Medic', gf7: 'Diehard', si7: 'Medicine', cf8: "Doctor's Visitation" }, false)
  if (name === 'import') {
    fill(state.slots, { af5: 'Clever Improviser', b5: { free: ['Int', 'Con', 'Dex', 'Wis'] }, si5: 'Medicine' }, true)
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
// #664: the whole slot list and the level (granted slots come and go; level changes are undoable).
function snap() { return JSON.stringify({ s: state.slots, L: state.level, o: state.overrides, c: state.conds, h: [state.hpCur, state.hpTemp, state.petHp], p: state.pets, g: [state.gear, state.money, state.abp], x: state.ch, v: state.variants }) }
export const snapshot = snap
// #704: counts undo and redo, so take C of the dormancy prototype doesn't ask again on them.
export const restores = { n: 0 }
export function restore(j) {
  restores.n++
  const { s, L, o, c, h, p, g, x, v } = JSON.parse(j)
  if (x) state.ch = x // #669 choices prototype
  if (v) state.variants = v // #675: variant rules are per character and undoable
  if (g) [state.gear, state.money, state.abp] = g
  state.conds = c; [state.hpCur, state.hpTemp, state.petHp] = h; state.pets = p
  state.slots = s; state.level = L
  state.overrides = o
}
export function commit(label) {
  if (state.batching) { state.batchLabels.push(label); return }
  state.history.push({ label, before: snap() })
  state.future = []
}
// #664: every pick goes through the level-up prototype's change pipeline (consequences, grants, retraining).
export function setPick(sl, v) { requestChange(sl, v) }
export function clearSlot(sl) { clearPick(sl) }
export function ackSlot(sl) { ackPick(sl) }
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
// #664: variant B turns "+" into a guided level-up; A and C change the level at once (one undo entry).
export function setLevel(n) { if (lv.variant === 'B' && n === state.level + 1 && !lv.guide) startGuide(n); else changeLevel(n) }
export function setBoosts(sl, v) { requestChange(sl, JSON.parse(JSON.stringify(v))) }
export function inspect(key) { state.inspect = key }
// #664: a retrained slot counts with its value at the current level.
const activeSlots = () => state.slots.filter((x) => x.level <= state.level && !isDormant(x)).map((x) => (x.retrains?.length ? { ...x, value: valAt(x, state.level), real: x } : x))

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
// #668: a staff with weapon stats is held like a weapon.
// #668: Not carried, directly or inside a container that is Not carried.
export const notCarried = (g) => { for (let d = g.in, n = 0; d && n < 50; d = state.gear.find((x) => x.uid === d)?.in, n++) if (d === 'stash') return true; return false }
export const isWeapon = (g) => g.kind === 'weapon' || g.kind === 'staff'
// #668: a wand or other held item (no weapon stats) takes a hand too; it is held from the Weapons tab's "Other held items".
export const isHeldItem = (g) => !isWeapon(g) && (g.kind === 'wand' || ITEM[g.id]?.cat === 'Held items' || (/held/.test(ITEM[g.id]?.usage || '') && !/worn/.test(ITEM[g.id]?.usage || '')))
const heldWeapons = () => state.gear.filter((g) => (isWeapon(g) || isHeldItem(g)) && g.on)
const shieldNow = () => state.gear.find((g) => g.kind === 'shield' && g.on)
export const shieldHands = (g) => (!g || !g.on ? 0 : g.buckler ? (g.raised ? 1 : 0) : 1)
export const handsInUse = () => heldWeapons().reduce((n, g) => n + (g.grip ?? 1), 0) + shieldHands(shieldNow())
const released = (names) => { if (names.length) state.notice = `Hands full: put away ${names.join(', ')}` }
function enforceHands(g) {
  const dropped = []
  for (const w of heldWeapons().filter((x) => x !== g)) { if (handsInUse() <= MAX_HANDS) break; w.on = false; dropped.push(shown(w)) }
  const sh = shieldNow()
  if (handsInUse() > MAX_HANDS && sh) { if (sh.buckler) sh.raised = false; else { sh.on = false; sh.raised = false } dropped.push(shown(sh) + (sh.buckler ? ' (lowered)' : '')) }
  released(dropped)
}
function fitShield() {
  const dropped = []
  for (const w of heldWeapons()) { if (handsInUse() <= MAX_HANDS) break; w.on = false; dropped.push(shown(w)) }
  released(dropped)
}
export function toggleGrip(g) { g.grip = g.grip === 1 ? 2 : 1; if (g.on) enforceHands(g) }
export function toggleEquip(g) {
  if (isWeapon(g) || isHeldItem(g)) { g.on = !g.on; if (g.on) { g.in = null; enforceHands(g) } return } // drawing takes it out of its container or the stash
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
  const scores = scoresAt(state.slots, L)
  const mods = Object.fromEntries(ABILS.map((a) => [a, mod(scores[a])]))
  const feats = act.filter((x) => x.kind === 'feat' && x.value).map((x) => x.value)
  const has = (n) => feats.includes(n)
  const rank = skillsAt(L).rank
  const ctx = { level: L, has, rank }
  const rows = []
  const byKey = {}
  const activeBy = Object.fromEntries(['self', 'companion', 'eidolon', 'familiar'].map((w) => [w, resolveActive(state.conds[w] || [])]))
  // `target` (#666): what kind of number this is, so conditions know whether they apply. `who`: whose conditions.
  const add = (key, label, parts, extra = {}, target = null, who = 'self', ctx = { level: L }) => {
    const ov = who === 'self' ? state.overrides.filter((o) => o.stat === label) : []
    const cl = target ? linesFor(target, activeBy[who], ctx) : { winners: [], losers: [], situational: [], delta: 0 }
    const lines = [...parts, ...ov.map((o) => ({ label: o.from === 'pb' ? 'Custom modifier, to match Pathbuilder' : 'Custom modifier', v: o.delta, override: true })),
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
  // #668 item bonuses: ABP, resilient runes, invested items and armor property runes. Item bonuses don't stack: highest wins.
  const abp = state.abp ? abpAt(L) : null
  const bodyArmor = state.gear.find((g) => g.kind === 'armor' && g.on)
  const saveItem = state.abp ? (abp.save ? [{ label: 'Saving throw potency (automatic bonus progression)', v: abp.save }] : []) : bodyArmor?.runes?.str ? [{ label: `${RUNES.armor.str[bodyArmor.runes.str].name} rune (${shown(bodyArmor)})`, v: RUNES.armor.str[bodyArmor.runes.str].save }] : []
  const itemBonus = (key) => {
    const c = []
    for (const g of state.gear) {
      const b = ITEM[g.id]?.bonus
      if (b && b.stat === key && g.invested) c.push({ label: `${shown(g)} (invested)`, v: b.v })
      if (g === bodyArmor) for (const x of activeProps(g, state)) { const r = x.def; if (r?.bonus?.stat === key) c.push({ label: `${x.name} rune (${shown(g)})`, v: r.bonus.v }) }
    }
    const best = c.sort((a, b) => b.v - a.v)[0]
    return best ? [best] : []
  }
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
    const cap = body && ITEM[body.id]?.armor ? ITEM[body.id].armor.dexCap : 99
    const parts = [{ label: 'Base', v: 10 }, { label: cap < mods.Dex ? `Dex (capped at ${cap})` : 'Dex', v: Math.min(mods.Dex, cap) }, ...levelLines(L, trained ? 2 : 0), { label: worn ? (trained ? `${shown(worn)} (trained)` : `${shown(worn)} (untrained)`) : 'Unarmored (trained)', v: trained ? 2 : 0 }]
    // #668: the armor's item bonus plus its potency rune, or defense potency under ABP (the rune does not exist then).
    const pot = state.abp ? abp.def : body?.runes?.pot || 0
    // #673: the potency rune is its own line (it is part of the armor's item bonus, so they add), named after the rune.
    if (worn) parts.push({ label: `${shown(worn)} item bonus`, v: worn.ac })
    if (pot && !state.abp) parts.push({ label: `${fundName('armor', 'pot', pot)} rune (${shown(body)})`, v: pot })
    if (state.abp && abp.def) parts.push({ label: `Defense potency (automatic bonus progression)`, v: abp.def })
    if (sh) parts.push({ label: `${shown(sh)} raised`, v: sh.ac })
    add('ac', 'Armor Class', parts, {}, tg('ac', 'dex'))
  }
  add('fort', 'Fortitude', [{ label: 'Con', v: mods.Con }, ...levelLines(L, 2), { label: 'Trained', v: 2 }, ...saveItem], { rank: 2 }, tg('check', 'con', 'save', 'fortitude'))
  add('ref', 'Reflex', [{ label: 'Dex', v: mods.Dex }, ...levelLines(L, 2), { label: 'Trained', v: 2 }, ...saveItem], { rank: 2 }, tg('check', 'dex', 'save', 'reflex'))
  add('will', 'Will', [{ label: 'Wis', v: mods.Wis }, ...levelLines(L, 4), { label: 'Expert', v: 4 }, ...saveItem], { rank: 4 }, tg('check', 'wis', 'save', 'will'))
  add('perc', 'Perception', [{ label: 'Wis', v: mods.Wis }, ...levelLines(L, 2), { label: 'Trained', v: 2 }, ...(abp?.perc ? [{ label: 'Perception potency (automatic bonus progression)', v: abp.perc }] : [])], { rank: 2 }, tg('check', 'wis', 'perception'))
  add('init', 'Initiative', [{ label: 'Perception', v: mods.Wis + (state.variants.pwl ? 0 : L) + 2 }], {}, tg('check', 'wis', 'initiative'))
  add('spelldc', 'Spell DC', [{ label: 'Base', v: 10 }, { label: 'Int', v: mods.Int }, ...levelLines(L, 2), { label: 'Trained', v: 2 }], { rank: 2 }, tg('dc', 'int', 'spell'))
  add('spellatk', 'Spell attack', [{ label: 'Int', v: mods.Int }, ...levelLines(L, 2), { label: 'Trained', v: 2 }], { rank: 2 }, tg('check', 'int', 'spell', 'attack'))
  add('classdc', 'Class DC', [{ label: 'Base', v: 10 }, { label: 'Int', v: mods.Int }, ...levelLines(L, 2), { label: 'Trained', v: 2 }], { rank: 2 }, tg('dc', 'int', 'classdc'))
  const skills = SKILLS.map((name) => {
    const r = rank(name)
    const row = add('sk:' + name, name, [{ label: SK[name], v: mods[SK[name]] }, ...levelLines(L, r), { label: `Rank ${RANK_LETTER[r]}`, v: r }, ...itemBonus('sk:' + name)], { rank: r, abil: SK[name] }, tg('check', SK[name].toLowerCase(), 'skill', name.toLowerCase()))
    return row
  })
  // #668: weapons come from the inventory (anything with weapon stats that is carried), with runes or ABP.
  const weapons = state.gear.filter((g) => !notCarried(g) && (g.id ? ITEM[g.id]?.weapon : WEAPONS.find((w) => w.name === g.name))).map((item) => {
    const c = item.id ? ITEM[item.id].weapon : null
    const w = c ? { name: item.name, die: '1' + c.die, type: c.type, traits: c.traits, abil: c.melee ? 'Str' : 'Dex', melee: c.melee, finesse: !!c.finesse } : WEAPONS.find((x) => x.name === item.name)
    const a = w.finesse ? Math.max(mods.Str, mods.Dex) : mods[w.abil]
    const useAbil = w.finesse ? (mods.Dex >= mods.Str ? 'Dex' : 'Str') : w.abil
    const pot = state.abp ? abp.atk : item.runes?.pot || 0
    const potLine = pot ? [{ label: state.abp ? 'Attack potency (automatic bonus progression)' : `+${pot} weapon potency rune`, v: pot }] : []
    const r = add('w:' + item.uid, `${shown(item)} Strike`, [{ label: useAbil, v: a }, ...levelLines(L, 2), { label: 'Trained', v: 2 }, ...potLine], {}, tg('check', useAbil.toLowerCase(), 'attack', w.melee ? 'melee' : 'ranged'))
    const atk = r.value
    const enf = activeBy.self.find((c) => c.id === 'enfeebled' && !c.suppressedBy)
    const dmgBonus = (w.melee ? mods.Str : 0) - (enf && w.melee ? enf.value : 0)
    const dice = state.abp ? abp.dice : 1 + (item.runes?.str || 0)
    const dieSize = (c?.versatileGrip && item.grip === 2) || (!c && w.name === 'Staff' && item.grip === 2) ? 'd8' : w.die.replace(/^\d+/, '')
    // #673: damage has its own block in the Strike breakdown: dice and where they come from, the ability, then each property
    // rune's dice; dormant and outranked runes are listed struck through with the reason.
    const ps = propStatus(item, state)
    const extra = ps.filter((x) => x.status === 'active' && x.def?.dmg).map((x) => x.def.dmg)
    const diceFrom = state.abp ? (abp.dice > 1 ? 'Devastating attacks (automatic bonus progression)' : 'Weapon die') : item.runes?.str ? `${fundName('weapon', 'str', item.runes.str)} rune` : 'Weapon die'
    const dmgLines = [{ text: `${dice}${dieSize}`, label: diceFrom }, ...(dmgBonus ? [{ text: sg(dmgBonus), label: enf && w.melee ? `Str, less enfeebled ${enf.value}` : 'Str' }] : []),
      ...ps.filter((x) => x.def?.dmg || x.status !== 'active').map((x) => ({ text: x.def?.dmg ? '+' + x.def.dmg : '—', label: `${x.name} rune`, struck: x.status !== 'active', note: statusNote(x) }))]
    r.dmgLines = dmgLines
    return { ...w, item, atk, key: 'w:' + item.uid, dmg: `${dice}${dieSize}${dmgBonus ? sg(dmgBonus) : ''} ${w.type}${extra.length ? ' + ' + extra.join(' + ') : ''}`, lines: r.lines, runes: ps }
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
      ac: stat('companion', nm, 'ac', 'AC', [{ label: 'Base', v: 10 }, { label: 'Dex', v: m('dex') }, ...levelLines(L, 2), { label: 'Trained', v: 2 }, ...lineIf(inc, c.incredible, inc?.ac), ...lineIf(c.barding, 'Barding', 1)], tg('ac', 'dex')),
      fort: stat('companion', nm, 'fort', 'Fortitude', [{ label: 'Con', v: m('con') }, ...levelLines(L, 2), { label: mature ? 'Expert (Mature)' : 'Trained', v: mature ? 4 : 2 }], tg('check', 'con', 'save', 'fortitude')),
      ref: stat('companion', nm, 'ref', 'Reflex', [{ label: 'Dex', v: m('dex') }, ...levelLines(L, 2), { label: mature ? 'Expert (Mature)' : 'Trained', v: mature ? 4 : 2 }], tg('check', 'dex', 'save', 'reflex')),
      will: stat('companion', nm, 'will', 'Will', [{ label: 'Wis', v: m('wis') }, ...levelLines(L, 2), { label: mature ? 'Expert (Mature)' : 'Trained', v: mature ? 4 : 2 }], tg('check', 'wis', 'save', 'will')),
      perc: stat('companion', nm, 'perc', 'Perception', [{ label: 'Wis', v: m('wis') }, ...levelLines(L, 2), { label: mature ? 'Expert (Mature)' : 'Trained', v: mature ? 4 : 2 }], tg('check', 'wis', 'perception')),
      atk: stat('companion', nm, 'atk', a.attack, [{ label: 'Str', v: m('str') }, ...levelLines(L, 2), { label: 'Trained', v: 2 }], tg('check', 'str', 'attack', 'melee')),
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
      perc: stat('familiar', nm, 'perc', 'Perception', [...levelLines(L, 2), { label: 'Int (casting attribute)', v: castMod }], tg('check', 'wis', 'perception')),
      atk: stat('familiar', nm, 'atk', 'Stealth', [...levelLines(L, 2), { label: 'Int (casting attribute)', v: castMod }], tg('check', 'dex', 'skill', 'stealth')),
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
      ac: stat('eidolon', nm, 'ac', 'AC', [{ label: 'Base', v: 10 }, { label: `Dex (${e.preset})`, v: pr.dex }, ...boostLine('Dex'), ...levelLines(L, 2), { label: 'Trained', v: 2 }, { label: `${e.preset} armor`, v: pr.ac }], tg('ac', 'dex')),
      fort: stat('eidolon', nm, 'fort', 'Fortitude', [{ label: 'Con', v: m.Con }, ...levelLines(L, 2), { label: 'Expert', v: 4 }], tg('check', 'con', 'save', 'fortitude')),
      ref: stat('eidolon', nm, 'ref', 'Reflex', [{ label: 'Dex', v: m.Dex }, ...levelLines(L, 2), { label: 'Trained', v: 2 }], tg('check', 'dex', 'save', 'reflex')),
      will: stat('eidolon', nm, 'will', 'Will', [{ label: 'Wis', v: m.Wis }, ...levelLines(L, 2), { label: 'Expert', v: 4 }], tg('check', 'wis', 'save', 'will')),
      perc: stat('eidolon', nm, 'perc', 'Perception', [{ label: 'Wis', v: m.Wis }, ...levelLines(L, 2), { label: 'Trained', v: 2 }], tg('check', 'wis', 'perception')),
      atk: stat('eidolon', nm, 'atk', t.attack, [{ label: `Str (${e.preset})`, v: pr.str }, ...boostLine('Str'), ...levelLines(L, 2), { label: L >= 5 ? 'Expert' : 'Trained', v: L >= 5 ? 4 : 2 }], tg('check', 'str', 'attack', 'melee')),
    }
    pets.push({ id: 'eidolon', name: nm, kind: 'Eidolon', sub: `${e.type} · ${e.preset}`, sharedHp: true, hp: byKey.hp, st, attack: t.attack, dmg: `${L >= 7 ? 2 : 1}d8+${m.Str} P`, speed: '25 ft', size: 'Medium', senses: 'darkvision',
      mods: m, abilities: [[e.type + ' eidolon', t.text], ...e.evolutions.map((n) => [n, 'Evolution feat (toy).'])] })
  }
  if (P.follower) pets.push({ id: 'follower', name: petName('follower'), kind: 'Follower', sub: P.follower.type ? `${P.follower.tier} ${P.follower.type}` : P.follower.tier, unsupported: P.follower.unsupported, abilities: [] })
  const resist = resistances(state.gear.find((g) => g.kind === 'armor' && g.on), state) // #673
  return { scores, mods, rows, byKey, skills, weapons, ctx, spells: SPELLS, gear: GEAR, basic: BASIC_ACTIONS, featList, L, pets, activeBy, resist }
})

// #664: the old store API, answered by the level-up prototype.
export function optionsFor(sl) { return candidates(sl) }
export function slotStatus(sl) { const st = statusOf(sl); return st === 'acked' ? 'ok' : st }
export function slotText(sl) {
  // #669 choices prototype rows and feats with a choice inside them
  const x = choiceText(sl); if (x !== null) return x
  const v = valAt(sl, Math.max(state.level, sl.level)); return sl.kind === 'boost' ? summary(tally(sl, whoAt(sl.level), v || {}).boosts) : Array.isArray(v) ? v.join(', ') : v || ''
}
export const issues = flagged
export const todos = open
export const STATUS_TEXT = { unmet: 'Prerequisite not met', unchecked: 'Prerequisite not checked', unsupported: 'Unsupported (kept as imported)', todo: 'Choose', shaky: 'Leans on a flagged choice', 'orphan-empty': 'No longer granted' }
export function explain(sl) {
  const a = analysis.value[sl.id]
  return (a?.problems || []).map((p) => `${p.text}: ${p.why}`).join('; ')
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
