// The open character: the engine's session, and the way every change goes. After each change the parts the screens read are
// copied into `state`, and `view` holds the engine's own view (sheet, plan, choices) for the rest of the store.
//
// Items are the engine's: `state.gear` holds a row for each (gearRows.js), and `commitGear` hands a change of the rows back to it.
// The toy parts (runes, buying and selling, table state, the casters the rules don't give yet) aren't in the engine yet. They share its history: a toy change calls
// `commit(label)` just before it, which adds a `mark` entry, and a copy of the toy state is kept beside each entry.
import { reactive, shallowRef } from 'vue'
import { openSession } from '../../engine/index.js'
import { state } from './state.js'
import { slotViews } from './slots.js'
import { gearRows, storedItem } from './gearRows.js'
import { sp, syncCasters, engine as casting } from '../spells/spells.js'

/** The engine's view of the open character; null before one is open. A new object after every change. */
export const view = shallowRef(null)
let session = null
let walk = null
// For each history entry: the toy state before it (after it, once undone), whether it was play, and a rest's spell marks.
const toy = { past: [], future: [] }
/** Counts what was done, undone and redone: edits of the character, and play, which only changes its table state. */
export const changes = reactive({ edit: 0, play: 0 })
const count = (isPlay) => changes[isPlay ? 'play' : 'edit']++
/** Whether two characters differ in their table state alone. */
const onlyPlay = (a, b) => JSON.stringify({ ...a, table: 0, marks: 0 }) === JSON.stringify({ ...b, table: 0, marks: 0 })

export const toySnapshot = () => JSON.stringify({ g: [state.gear, state.money, state.abp] })
export function toyRestore(json) {
  const { g } = JSON.parse(json)
  ;[state.gear, state.money, state.abp] = g
}

/** Every pet by key: see state.pets. */
const petsOf = ({ pets }) => Object.fromEntries(pets.map((p) => [p.key, { name: p.name, label: p.label, planned: p.planned }]))

function publish() {
  const { character } = session.view
  view.value = session.view
  state.level = character.level
  state.ch.details = { ...character.details, name: character.name }
  state.overrides = character.modifiers.map((m) => ({ stat: m.stat, delta: m.amount, label: m.label || null, note: m.note || '' }))
  Object.assign(state.variants, { freeArchetype: !!character.variants.freeArchetype, ancestryParagon: !!character.variants.ancestryParagon, pwl: !!character.variants.proficiencyWithoutLevel, weightlessCoins: !!character.variants.weightlessCoins, noBulk: !!character.variants.noBulkTracking })
  state.money = { ...character.inventory.money }
  state.abp = !!character.variants.abp
  state.slots = slotViews(session.view)
  state.gear = gearRows(session.view, state.gear)
  state.curseboundMax = session.view.curseboundMax
  state.pets = petsOf(session.view)
  state.conds = Object.fromEntries(['self', 'companion', 'eidolon', 'familiar', ...Object.keys(state.pets)].map((who) => [who, session.view.conditions(who)]))
  syncCasters(session.view)
  state.history = session.history.map((label) => ({ label }))
  state.future = session.future.map((label) => ({ label }))
}

/**
 * Open a character: `from` is a saved { document }, or the { actions } that make one (see the engine's openSession, whose DocumentError
 * comes through). The toy state is set by the caller first.
 */
export function openCharacter(bundle, from) {
  session = openSession({ bundle, ...from })
  walk = null
  toy.past = []; toy.future = []
  publish()
  return session
}

/** The engine's session and what goes with it, to come back to; and going back to it, after the toy state has been restored. */
export const keepSession = () => ({ session, past: toy.past, future: toy.future })
export function resumeSession(kept) {
  ({ session } = kept)
  walk = null
  toy.past = kept.past; toy.future = kept.future
  restores.n++ // a restore, not a change
  publish()
}

/** The table state to keep beside the document. */
export const tableState = () => session.table
/** The open character as a document to save, and the note that it was saved: see the engine's session. */
export const writeDocument = (as) => session.write(as)
export const documentSaved = (document) => session.saved(document)

casting.apply = (action) => apply(action)

/** Do an engine action. Returns what the engine says it did: { changed, label, flagged, removed }. */
export function apply(action) { return run(action, toySnapshot()) }
/** `apply`, for a repair: cancelling the step dialog's current step leaves it done. */
export function keep(action) { return run(action, toySnapshot(), { send: walk ? (a) => walk.keep(a) : undefined }) }
function run(action, before, { playing, used, send = (a) => session.apply(a) } = {}) {
  const was = session.view.character
  const done = send(action)
  if (!done.changed) return done
  // A `mark` says nothing of what it was for: it is an edit unless its caller says it was play.
  const isPlay = playing ?? (action.type !== 'mark' && onlyPlay(was, session.view.character))
  if (!walk) { toy.past.push({ state: before, play: isPlay, used }); toy.future = [] }
  publish()
  count(isPlay)
  return done
}
/** Call just before changing toy state: adds the history entry the change belongs to. `playing`: it is play, not an edit. */
export function commit(label, { playing = false } = {}) { run({ type: 'mark', label }, toySnapshot(), { playing }) }
/** Play that changes toy state too, as one entry: `change` does that and returns the engine's action. `used`: spell marks undo gives back. */
export function play(change, { used } = {}) {
  const before = toySnapshot()
  return run(change(), before, { playing: true, used })
}

/** The action that gives a character the items of these rows, and the coins. */
export const stock = (rows, money, label = 'Items', stored = []) => {
  const now = new Map(stored.map((it) => [it.uid, it]))
  return { type: 'mark', label, items: rows.map((r) => storedItem(r, now.get(r.uid))), money }
}
/** Change the rows of `state.gear` (and the coins) in `change`: one history entry, and the engine gets the items as they are after it. */
export function commitGear(label, change) {
  const before = toySnapshot()
  change()
  return run(stock(state.gear, state.money, label, view.value.character.inventory.items), before)
}

/** The character as an action would leave it, for what a picker shows of an answer not applied yet. */
export const draft = (action) => session.draft(action)
/** What would put right the prerequisites of a slot's pick, or of an entry not picked yet. */
export const repairs = (slot, entry) => session.repairs(slot, entry)

// Counts undo and redo, so a watcher can tell a restore from a change (runes/dorm.js).
export const restores = { n: 0 }
/** Undo or redo one entry: its toy state (and a rest's spell marks) change places with what is there now. */
function step(move, from, to) {
  const now = toySnapshot()
  if (!session[move]()) return
  restores.n++
  const entry = from.pop()
  const used = entry.used === undefined ? undefined : JSON.stringify(sp.used)
  if (entry.used !== undefined) sp.used = JSON.parse(entry.used)
  to.push({ state: now, play: entry.play, used })
  toyRestore(entry.state)
  publish()
  count(entry.play)
}
export const undo = () => step('undo', toy.past, toy.future)
export const redo = () => step('redo', toy.future, toy.past)
export function revertTo(i) { while (!walk && session.history.length > i) undo() }

/** The step dialog's walk through a level: one history entry however many steps. */
export function startWalk() {
  const start = toySnapshot()
  let entered = start
  const inner = session.walk()
  walk = inner
  return {
    step() { if (walk !== inner) return; inner.step(); entered = toySnapshot() },
    /** Drop the current step. */
    cancel() { if (walk !== inner) return; inner.cancel(); restores.n++; toyRestore(entered); publish(); count(false) },
    finish() {
      if (walk !== inner) return
      walk = null
      const done = inner.finish().changed
      if (done) { toy.past.push({ state: start, play: false }); toy.future = [] }
      publish()
      if (done) count(false)
    },
  }
}
