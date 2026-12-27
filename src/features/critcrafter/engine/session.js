// An open character: the present, its history, and what is derived from it.
import { ACTIONS } from './actions/index.js'
import { View } from './view.js'
import { repairsFor } from './prerequisites/repairs.js'
import { writeDocument } from './document/write.js'
import { writePathbuilder } from './pathbuilder/write.js'
import { blankTable } from './table.js'
import { followInnovation } from './gear/innovationWeapon.js'

const BAD = new Set(['unmet', 'unchecked', 'shaky', 'orphan-empty'])
const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b)

export class Session {
  #book; #views = new WeakMap(); #walk = null
  #present; #past = []; #future = []
  #envelope // what a document holds beside the character: { id, createdAt, extensions, import }

  /** What opening on a newer bundle changed, or null: see openSession. */
  upgrade = null

  constructor(book, character, envelope = {}) { this.#book = book; this.#present = character; this.#envelope = envelope }

  /**
   * The character as a document to save. `now` is the time (ISO 8601). `id` is a UUID: without it, the one it was opened or last saved with;
   * another one makes the document a new character, created now, with `name` if given. Writing changes nothing here: say `saved` once it is.
   */
  write({ id = this.#envelope.id, name, now }) {
    if (!id || !now) throw new Error('A document needs an id and the time')
    // The document is the character without its table state, numbers included.
    const { character } = this.view
    const saved = { ...character, name: name ?? character.name, table: blankTable() }
    const view = same(saved, character) ? this.view : new View(saved, this.#book)
    return writeDocument(view, id === this.#envelope.id ? this.#envelope : { ...this.#envelope, id, createdAt: now }, now)
  }
  /** The character as a Pathbuilder export, and what that format loses: see pathbuilder/write.js. Table state is in neither. */
  pathbuilder() { return writePathbuilder(new View({ ...this.view.character, table: blankTable() }, this.#book)) }
  /** This session is now the character of that document: `write` keeps its id and creation date. */
  saved({ id, meta }) { this.#envelope = { ...this.#envelope, id, createdAt: meta.createdAt } }

  /** The table state to store beside the document, for `openSession({ document, table })`. */
  get table() { return structuredClone(this.#present.table) }

  /** The character as it is: { level, sheet, plan, slot(id), choice(id) }. */
  get view() { return this.#viewOf(this.#present) }
  #viewOf(character) {
    if (!this.#views.has(character)) this.#views.set(character, new View(character, this.#book))
    return this.#views.get(character)
  }

  #run(character, action) {
    const act = ACTIONS[action.type]
    if (!act) throw new Error(`No action "${action.type}"`)
    const next = act(character, action, this.#viewOf(character))
    next.character = followInnovation(character, next.character, this.#book)
    return same(next.character, character) ? { character, label: '' } : next
  }

  /** The character as these actions would leave it. Nothing is kept. */
  draft(...actions) {
    let c = this.#present
    for (const a of actions) c = this.#run(c, a).character
    return this.#viewOf(c)
  }

  /** What would put a pick's prerequisites right, or those of an entry not picked yet: see prerequisites/repairs.js. */
  repairs(slot, entry) { return repairsFor(this.view, (...actions) => this.draft(...actions), slot, entry) }

  /**
   * Do an action. One that changes nothing adds no history entry.
   * @returns {{ changed: boolean, label: string, flagged: string[], removed: string[], putAway?: { uid: string, lowered: boolean }[] }} `flagged`: slots now in trouble that weren't;
   *   `removed`: slots that are gone; `putAway`: what had to leave the hands.
   */
  apply(action) {
    const ran = this.#run(this.#present, action)
    const { label, ...more } = ran
    let { character } = ran
    delete more.character
    // Once the Bulk is back under the limit, Encumbered comes again the next time it is crossed.
    if (character !== this.#present && character.table.unburdened && !this.#viewOf(character).bulk.encumbered) character = { ...character, table: { ...character.table, unburdened: false } }
    if (character === this.#present) return { changed: false, label: '', flagged: [], removed: [] }
    const before = this.view.plan
    if (this.#walk) this.#walk.labels.push(label)
    else { this.#past.push({ label, character: this.#present }); this.#future = [] }
    this.#present = character
    const was = new Map(before.map((s) => [s.id, s.status]))
    const now = new Map(this.view.plan.map((s) => [s.id, s.status]))
    return {
      ...more, changed: true, label, flagged: [...now].filter(([id, st]) => BAD.has(st) && !BAD.has(was.get(id))).map(([id]) => id), removed: [...was.keys()].filter((id) => !now.has(id)),
    }
  }

  /** Labels of what was done, oldest first, and of what can be redone, next first. */
  get history() { return this.#past.map((x) => x.label) }
  get future() { return this.#future.map((x) => x.label).reverse() }

  // While a walk is open these three do nothing and return false: its actions aren't in the history yet. Finish it first.
  undo() {
    if (this.#walk) return false
    const last = this.#past.pop()
    if (!last) return false
    this.#future.push({ label: last.label, character: this.#present })
    this.#present = last.character
    return true
  }
  redo() {
    if (this.#walk) return false
    const next = this.#future.pop()
    if (!next) return false
    this.#past.push({ label: next.label, character: this.#present })
    this.#present = next.character
    return true
  }
  /** Go back to how it was before history entry `index` was done; the rest can be redone. */
  revertTo(index) {
    if (this.#walk) return false
    while (this.#past.length > Math.max(0, index)) this.undo()
    return true
  }

  /**
   * Several actions as one history entry (the step dialog's walk through a level).
   * @returns {{ step(): void, keep(action): object, cancel(): void, finish(): { changed: boolean, label: string } }} `step` starts the next step;
   *   `keep` does an action that `cancel` won't drop (a repair), and returns what `apply` does; `cancel` drops the rest of the current step only;
   *   `finish` closes the walk, as the one action or as "3 choices". Any other action applied meanwhile belongs to the current step.
   *   After `finish` all four do nothing.
   */
  walk() {
    if (this.#walk) throw new Error('A walk is already open')
    const start = this.#present
    const walk = this.#walk = { labels: [] }
    let entered = { character: start, labels: [] }
    return {
      step: () => { if (this.#walk === walk) entered = { character: this.#present, labels: [...walk.labels] } },
      keep: (action) => {
        if (this.#walk !== walk) return { changed: false, label: '', flagged: [], removed: [] }
        const done = this.apply(action)
        if (done.changed) entered = { character: this.#run(entered.character, action).character, labels: [...entered.labels, done.label] }
        return done
      },
      cancel: () => {
        if (this.#walk !== walk) return
        this.#present = entered.character; walk.labels = [...entered.labels]
      },
      finish: () => {
        if (this.#walk !== walk) return { changed: false, label: '' }
        this.#walk = null
        const n = walk.labels.length
        if (!n || same(this.#present, start)) { this.#present = start; return { changed: false, label: '' } }
        const label = n === 1 ? walk.labels[0] : `${n} choices`
        this.#past.push({ label, character: start }); this.#future = []
        return { changed: true, label }
      },
    }
  }
}
