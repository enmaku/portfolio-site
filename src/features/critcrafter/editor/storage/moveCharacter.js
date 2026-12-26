// Moving a character from one store to the other (#694 item 4: it lives in exactly one). It is written to the new place and then
// removed from the old one. A move that is cut off in between, or whose answer is lost, is noted in this browser and finished
// later (finishMoves). Whatever happens, a copy is only removed when the other one is known to be there.
import { StorageError } from './characterStore.js'

const NOTES = 'critcrafter-moves' // id → { from, to, owner }
const notes = () => { try { return JSON.parse(localStorage.getItem(NOTES)) || {} } catch { return {} } }
function note(id, what) {
  const all = notes()
  if (what) all[id] = what
  else delete all[id]
  try { localStorage.setItem(NOTES, JSON.stringify(all)) } catch { /* only an interrupted move is then left in both */ }
}
/** Is there a move of this account's still to be settled? */
export const unsettled = (owner) => Object.values(notes()).some((move) => move.owner === owner)
const done = (promise) => promise.then(() => true, () => false)

/**
 * @param {string} id
 * @param {{ from: 'browser'|'cloud', to: 'browser'|'cloud', source: object, target: object, owner: string }} move the two places
 *   and their stores (characterStore.js); owner: whose cloud it is
 * @returns {Promise<{ entry: object, was: string }>} the entry in its new place, and the revision it was moved from
 * Throws a StorageError: 'gone', 'conflict' (it changed meanwhile, or is in both places already), or what the store said. The
 * character is then where it was. `error.unsure`: that couldn't be checked, and finishMoves settles it.
 */
export async function moveCharacter(id, { from, to, source, target, owner }) {
  const found = await source.load(id)
  if (!found) throw new StorageError('gone')
  const meta = { ...found.entry.meta }
  delete meta.shareKey // a browser character has no viewer link, and a new one is made in the cloud
  const was = found.entry.revision
  note(id, { from, to, owner })
  /** Take the new copy away again, and pass on why. */
  async function undo(error) {
    if (await done(target.remove(id))) note(id)
    else error.unsure = true
    throw error
  }
  let entry
  try {
    entry = await target.save({ document: found.document, meta, ...(found.table && { table: found.table }) }, { expected: null })
  } catch (error) {
    if (error.code === 'conflict') { note(id); throw error } // one is there already: not ours to remove
    return undo(error) // it may have arrived, with the answer lost on the way
  }
  try { await source.remove(id, { expected: was }) } catch (error) {
    if (error.code === 'conflict') return undo(error)
    let still
    try { still = await source.load(id) } catch { error.unsure = true; throw error }
    if (still) return undo(error)
  }
  note(id)
  return { entry, was }
}

/**
 * Settle the moves that were cut off: where a character is in both places, the copy saved last stays (the new place, when they
 * are the same). Resolves to whether anything was removed. Moves of another account, or that can't be checked now, wait.
 */
export async function finishMoves({ browser, cloud, owner, skip = () => false }) {
  const stores = { browser, cloud }
  let removed = false
  for (const [id, move] of Object.entries(notes())) {
    if (move.owner !== owner || skip(id)) continue
    try {
      const [old, moved] = await Promise.all([stores[move.from].load(id), stores[move.to].load(id)])
      if (old && moved) {
        const [at, entry] = moved.entry.savedAt >= old.entry.savedAt ? [move.from, old.entry] : [move.to, moved.entry]
        await stores[at].remove(id, { expected: entry.revision })
        removed = true
      }
      note(id)
    } catch (error) { console.error(error) }
  }
  return removed
}
