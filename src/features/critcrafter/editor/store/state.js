// What the screens read. The character's choices, level, history and settings are copied here from the engine's session after
// every change (session.js): read them here, change them through the store's functions. The rest is what is open on screen, and the
// toy parts no engine ticket has replaced yet (see toy/). Imports nothing from the editor, so every other module can import it
// whatever the load order; keep it that way.
import { reactive } from 'vue'

export const ABILS = ['Str', 'Dex', 'Con', 'Int', 'Wis', 'Cha']
export const SKILLS = ['Acrobatics', 'Arcana', 'Athletics', 'Crafting', 'Deception', 'Diplomacy', 'Intimidation', 'Medicine', 'Nature', 'Occultism', 'Performance', 'Religion', 'Society', 'Stealth', 'Survival', 'Thievery']

export const state = reactive({
  // From the engine, read-only here. slots: see slots.js. overrides: custom modifiers { stat: stat key, delta, label }.
  level: 1, slots: [], overrides: [], history: [], future: [],
  // variants and money are the engine's too.
  variants: { freeArchetype: false, ancestryParagon: false, pwl: false, weightlessCoins: false, noBulk: false }, variantsFromImport: [],
  // ch.details is the engine's; the learned spells are toy.
  ch: null,
  // gear: a row for each of the engine's items, see gearRows.js. Change it with commitGear or the engine's actions.
  // pets: by key, { name, planned }.
  // Toy build data: automatic bonus progression. conds: conditions per creature.
  gear: [], money: { pp: 0, gp: 0, sp: 0, cp: 0 }, abp: false, pets: {},
  conds: { self: [], companion: [], eidolon: [], familiar: [] },
  curseboundMax: 0, // 0: no oracular curse
  // What is open on screen: a slot's picker, a pet's choice, a stat's breakdown, a stat's modifier dialog, and so on.
  picking: null, petChoice: null, inspect: null, reading: null, editing: null, hpDialog: false, hpWho: 'self', hpVia: null, hpShield: null, condPicker: null, condHover: null, settingsOpen: false,
  offer: null, // the 0 HP offer
  refTabReq: null, // a reference tab to switch to
  notice: '', // a toast to show
  upgrade: null, // what a rules update changed in the open character (release/RulesUpdated.vue)
  // Editor preferences, not game rules and not per character (attachSpells: "Attach spells" on any Gear item).
  options: { attachSpells: false },
})

// A nickname (#668) replaces the item's name wherever it is shown; the item itself, and its real name, stay as they are.
export function shown(g) { return g.nick || g.name }
// #668: Not carried, directly or inside a container that is Not carried.
export const notCarried = (g) => { for (let d = g.in, n = 0; d && n < 50; d = state.gear.find((x) => x.uid === d)?.in, n++) if (d === 'stash') return true; return false }

export function inspect(key) { state.inspect = key }
export function editMod(key) { state.editing = key }

// A pet's key is its kind of pet, numbered from the second on: "companion", "companion-2".
export const petKind = (id) => id.replace(/-\d+$/, '')
/** A pet's title: its name, else its kind and number ("Follower 2"), counted among the pets of that kind. */
export function petName(id) {
  const pet = state.pets[id]
  if (!pet || pet.name) return pet?.name || id
  const alike = Object.keys(state.pets).filter((k) => state.pets[k].label === pet.label).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
  return `${pet.label} ${alike.indexOf(id) + 1}`
}
