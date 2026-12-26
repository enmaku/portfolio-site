// The open character: the engine's session, and the way every change goes. After each change the parts the screens read are
// copied into `state`, and `view` holds the engine's own view (sheet, plan, choices) for the rest of the store.
//
// Items are the engine's: `state.gear` holds a row for each (gearRows.js), and `commitGear` hands a change of the rows back to it.
// The toy parts (runes, coins, table state, pets, learned spells) aren't in the engine yet. They share its history: a toy change calls
// `commit(label)` just before it, which adds a `mark` entry, and a copy of the toy state is kept beside each entry.
import { shallowRef } from 'vue'
import { openSession } from '../../engine/index.js'
import { state } from './state.js'
import { slotViews } from './slots.js'
import { gearRows, storedItem } from './gearRows.js'

/** The engine's view of the open character; null before one is open. A new object after every change. */
export const view = shallowRef(null)
let session = null
let walk = null
const toy = { past: [], future: [] } // the toy state before each history entry, and after each undone one

export const toySnapshot = () => JSON.stringify({ c: state.conds, h: [state.hpCur, state.hpTemp, state.petHp], p: state.pets, g: [state.gear, state.money, state.abp], l: state.ch?.learned, b: state.ch?.extraBook, w: [state.variants.weightlessCoins, state.variants.noBulk] })
export function toyRestore(json) {
  const { c, h, p, g, l, b, w } = JSON.parse(json)
  state.conds = c; [state.hpCur, state.hpTemp, state.petHp] = h; state.pets = p; [state.gear, state.money, state.abp] = g
  state.ch.learned = l; state.ch.extraBook = b;
  [state.variants.weightlessCoins, state.variants.noBulk] = w
}

function publish() {
  const { character } = session.view
  view.value = session.view
  state.level = character.level
  state.ch.details = { ...character.details, name: character.name }
  state.overrides = character.modifiers.map((m) => ({ stat: m.stat, delta: m.amount, label: m.label || null, note: m.note || '' }))
  Object.assign(state.variants, { freeArchetype: !!character.variants.freeArchetype, ancestryParagon: !!character.variants.ancestryParagon, pwl: !!character.variants.proficiencyWithoutLevel })
  state.slots = slotViews(session.view)
  state.gear = gearRows(session.view.gear, state.gear)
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

/** The open character as a document to save, and the note that it was saved: see the engine's session. */
export const writeDocument = (as) => session.write(as)
export const documentSaved = (document) => session.saved(document)

/** Do an engine action. Returns what the engine says it did: { changed, label, flagged, removed }. */
export function apply(action) { return run(action, toySnapshot()) }
function run(action, before) {
  const done = session.apply(action)
  if (!done.changed) return done
  if (!walk) { toy.past.push(before); toy.future = [] }
  publish()
  return done
}
/** Call just before changing toy state: adds the history entry the change belongs to. */
export function commit(label) { apply({ type: 'mark', label }) }

/** The action that gives a character the items of these rows. */
export const stock = (rows, label = 'Items', stored = []) => {
  const now = new Map(stored.map((it) => [it.uid, it]))
  return { type: 'mark', label, items: rows.map((r) => storedItem(r, now.get(r.uid))) }
}
/** Change the rows of `state.gear` (and the coins) in `change`: one history entry, and the engine gets the items as they are after it. */
export function commitGear(label, change) {
  const before = toySnapshot()
  change()
  return run(stock(state.gear, label, view.value.character.inventory.items), before)
}

/** The character as an action would leave it, for what a picker shows of an answer not applied yet. */
export const draft = (action) => session.draft(action)
/** What would put right the prerequisites of a slot's pick, or of an entry not picked yet. */
export const repairs = (slot, entry) => session.repairs(slot, entry)

// Counts undo and redo, so a watcher can tell a restore from a change (runes/dorm.js).
export const restores = { n: 0 }
export function undo() {
  const after = toySnapshot()
  if (!session.undo()) return
  restores.n++
  toy.future.push(after)
  toyRestore(toy.past.pop())
  publish()
}
export function redo() {
  const before = toySnapshot()
  if (!session.redo()) return
  restores.n++
  toy.past.push(before)
  toyRestore(toy.future.pop())
  publish()
}
export function revertTo(i) { while (!walk && session.history.length > i) undo() }

/** The step dialog's walk through a level: one history entry however many steps. */
export function startWalk() {
  const start = toySnapshot()
  let entered = start
  const inner = walk = session.walk()
  return {
    step() { if (walk !== inner) return; inner.step(); entered = toySnapshot() },
    /** Drop the current step. */
    cancel() { if (walk !== inner) return; inner.cancel(); restores.n++; toyRestore(entered); publish() },
    finish() {
      if (walk !== inner) return
      walk = null
      if (inner.finish().changed) { toy.past.push(start); toy.future = [] }
      publish()
    },
  }
}
