// The open character's state and its undo stack. Imports nothing from the editor, so every other module can import it
// whatever the load order; keep it that way.
import { reactive } from 'vue'

export const ABILS = ['Str', 'Dex', 'Con', 'Int', 'Wis', 'Cha']
export const SK = { Acrobatics: 'Dex', Arcana: 'Int', Athletics: 'Str', Crafting: 'Int', Deception: 'Cha', Diplomacy: 'Cha', Intimidation: 'Cha', Medicine: 'Wis', Nature: 'Wis', Occultism: 'Int', Performance: 'Cha', Religion: 'Wis', Society: 'Int', Stealth: 'Dex', Survival: 'Wis', Thievery: 'Dex' }
export const SKILLS = Object.keys(SK)
export const RANK_LETTER = { 0: 'U', 2: 'T', 4: 'E', 6: 'M', 8: 'L' }

export const state = reactive({
  preset: 'levelup', level: 5,
  // Build data: the choices (slots), custom modifiers, inventory, pets, variant rules and the choices inside choices (`ch`).
  slots: [], overrides: [], gear: [], money: { pp: 0, gp: 0, sp: 0, cp: 0 }, abp: false, pets: {}, ch: null,
  variants: { freeArchetype: false, ancestryParagon: false, pwl: false, weightlessCoins: false, noBulk: false }, variantsFromImport: [],
  // Table state: HP, conditions per creature, pet HP.
  hpCur: null, hpTemp: 0, conds: { self: [], companion: [], eidolon: [], familiar: [] }, petHp: { companion: null, familiar: null },
  // Undo. While `batching` is true commits only collect labels (the step dialog makes one entry of a walk).
  history: [], future: [], batching: false, batchLabels: [],
  // What is open on screen: a slot's picker, a pet's choice, a stat's breakdown, a stat's modifier dialog, and so on.
  picking: null, petChoice: null, inspect: null, editing: null, hpDialog: false, hpWho: 'self', condPicker: null, condHover: null, settingsOpen: false,
  offer: null, // the 0 HP offer
  refTabReq: null, // a reference tab to switch to
  notice: '', // a toast to show
  // Editor preferences, not game rules and not per character (attachSpells: "Attach spells" on any Gear item).
  options: { attachSpells: false },
})

// A nickname (#668) replaces the item's name wherever it is shown; the item itself, and its real name, stay as they are.
export function shown(g) { return g.nick || g.name }
// #668: Not carried, directly or inside a container that is Not carried.
export const notCarried = (g) => { for (let d = g.in, n = 0; d && n < 50; d = state.gear.find((x) => x.uid === d)?.in, n++) if (d === 'stash') return true; return false }

/* ---------- undo ---------- */
// #666: play actions (conditions, HP, rests) share the undo stack with edits (#661), so the snapshot carries them.
// #664: the whole slot list and the level (granted slots come and go; level changes are undoable).
function snap() { return JSON.stringify({ s: state.slots, L: state.level, o: state.overrides, c: state.conds, h: [state.hpCur, state.hpTemp, state.petHp], p: state.pets, g: [state.gear, state.money, state.abp], x: state.ch, v: state.variants }) }
export const snapshot = snap
// Counts undo and redo, so a watcher can tell a restore from a change (runes/dorm.js).
export const restores = { n: 0 }
export function restore(j) {
  restores.n++
  const { s, L, o, c, h, p, g, x, v } = JSON.parse(j)
  if (x) state.ch = x // #669: choices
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

export function inspect(key) { state.inspect = key }
export function editMod(key) { state.editing = key }
// One arbitrary modifier per stat (replaces any earlier one); 0 removes it.
export function setModifier(stat, delta) {
  commit(delta ? `${stat} modifier ${delta >= 0 ? '+' : ''}${delta}` : `${stat} modifier removed`)
  state.overrides = state.overrides.filter((o) => o.stat !== stat)
  if (delta) state.overrides.push({ stat, delta })
}

// The creatures that have their own stats and conditions (a follower has neither).
export const PETS = [{ id: 'companion' }, { id: 'familiar' }, { id: 'eidolon' }]
export const petName = (id) => {
  const p = state.pets[id]
  if (!p) return id
  return p.name || { companion: 'Animal companion', familiar: 'Familiar', eidolon: 'Eidolon', follower: 'Follower' }[id]
}
