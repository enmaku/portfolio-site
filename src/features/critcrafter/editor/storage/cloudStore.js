// Cloud characters in Firestore, behind the interface of characterStore.js. Under critcrafterOwners/{uid}, by character id:
//   characters/     { json }   the document as text: nothing but the character, and its size can be capped
//   characterMeta/  { revision, savedAt, summary, folder, autosave }   the owner's own (later a share key and a Pathbuilder id)
//   tables/         { play, toy }   table state, each as JSON text; a write replaces only the parts it names
// The owner's document itself is the counter behind the cap: { count, last }, written in the batch that adds or removes a
// character. firestore.rules holds the same limits; they are checked here first so that the user can be told which one.
import { collection, doc, getDocs, getDoc, runTransaction, setDoc } from 'firebase/firestore'
import { summaryOf } from '../../engine/index.js'
import { StorageError } from './characterStore.js'

export const CAP = 100 // characters per account (#694)
export const MAX_BYTES = 256 * 1024 // per character (#694)
const PARTS = ['play', 'toy']

const bytes = (text) => new TextEncoder().encode(text).length
function packTable(table) {
  const out = Object.fromEntries(PARTS.filter((part) => table[part] !== undefined).map((part) => [part, JSON.stringify(table[part])]))
  if (bytes(Object.values(out).join('')) > MAX_BYTES) throw new StorageError('too-large')
  return out
}
const unpackTable = (data) => Object.fromEntries(Object.entries(data).map(([part, json]) => [part, JSON.parse(json)]))
const toEntry = (id, { revision, savedAt, summary, ...meta }) => ({ id, revision, savedAt, summary, meta })

/**
 * @param {import('firebase/firestore').Firestore} db
 * @param {string} uid the signed-in owner
 * @param {{ renew?: () => Promise<unknown> }} [options] renew: get a fresh sign-in token, after the rules refused one
 */
export function cloudStore(db, uid, { renew } = {}) {
  const home = `critcrafterOwners/${uid}`
  const counter = doc(db, home)
  const refs = (id) => ({ character: doc(db, home, 'characters', id), meta: doc(db, home, 'characterMeta', id), table: doc(db, home, 'tables', id) })

  async function go(work) {
    try {
      try { return await work() } catch (error) {
        // A token from before the email was confirmed still says it isn't.
        if (!renew || error?.code !== 'permission-denied') throw error
        await renew()
        return await work()
      }
    } catch (error) {
      if (error instanceof StorageError) throw error
      throw new StorageError('cloud', error)
    }
  }
  // Revisions of saves that failed without saying whether they landed, by character. One that did land is our own write, not
  // a change made somewhere else.
  const unsure = new Map()
  // Every new or deleted character moves the one counter, so those writes go one at a time.
  let last = Promise.resolve()
  const inTurn = (work) => {
    const turn = last.then(work)
    last = turn.catch(() => {})
    return turn
  }
  const counted = async (tx) => (await tx.get(counter)).data()?.count ?? 0

  return {
    list: () => go(async () => {
      const found = await getDocs(collection(db, home, 'characterMeta'))
      // With no connection Firestore answers from its empty cache, which would read as "you have no characters".
      if (found.metadata.fromCache) throw new StorageError('cloud')
      return found.docs.map((d) => toEntry(d.id, d.data()))
    }),
    load: (id) => go(() => runTransaction(db, async (tx) => {
      const at = refs(id)
      const [meta, character, table] = await Promise.all([tx.get(at.meta), tx.get(at.character), tx.get(at.table)])
      if (!meta.exists() || !character.exists()) return null
      return { entry: toEntry(id, meta.data()), document: JSON.parse(character.data().json), table: table.exists() ? unpackTable(table.data()) : null }
    })),
    save: ({ document, meta, table }, { expected } = {}) => inTurn(() => go(async () => {
      const json = JSON.stringify(document)
      if (bytes(json) > MAX_BYTES) throw new StorageError('too-large')
      const packed = table === undefined ? undefined : packTable(table)
      const at = refs(document.id)
      const revision = crypto.randomUUID()
      const ours = unsure.get(document.id)
      const write = runTransaction(db, async (tx) => {
        const old = (await tx.get(at.meta)).data()
        if (expected !== undefined && (old?.revision ?? null) !== expected && !ours?.has(old?.revision)) throw new StorageError('conflict')
        // The rules count characters, not what is kept beside them.
        if (!old && !(await tx.get(at.character)).exists()) {
          const count = await counted(tx)
          if (count >= CAP) throw new StorageError('limit')
          tx.set(counter, { count: count + 1, last: document.id })
        }
        const next = { ...old, ...meta, revision, savedAt: document.meta.updatedAt, summary: summaryOf(document) }
        tx.set(at.character, { json })
        tx.set(at.meta, next)
        if (packed) tx.set(at.table, packed)
        return toEntry(document.id, next)
      })
      try {
        const entry = await write
        unsure.delete(document.id)
        return entry
      } catch (error) {
        if (!(error instanceof StorageError)) unsure.set(document.id, new Set([...unsure.get(document.id) ?? [], revision]))
        throw error
      }
    })),
    setMeta: (id, meta) => go(() => runTransaction(db, async (tx) => {
      const at = refs(id)
      const old = (await tx.get(at.meta)).data()
      if (!old) return null
      tx.update(at.meta, meta)
      return toEntry(id, { ...old, ...meta })
    })),
    // No transaction: play is written often, and a write made while the connection is down goes through when it is back.
    setTable: (id, table) => go(async () => {
      const at = refs(id)
      try { await setDoc(at.table, packTable(table), { merge: true }) } catch (error) {
        // The rules refuse table state for a character that is gone, which is nothing to report.
        if (error.code !== 'permission-denied' || (await getDoc(at.meta)).exists()) throw error
      }
    }),
    remove: (id, { expected } = {}) => inTurn(() => go(() => runTransaction(db, async (tx) => {
      const at = refs(id)
      if (expected !== undefined && (await tx.get(at.meta)).data()?.revision !== expected) throw new StorageError('conflict')
      if (!(await tx.get(at.character)).exists()) return
      const count = await counted(tx)
      tx.set(counter, { count: count - 1, last: id })
      for (const ref of Object.values(at)) tx.delete(ref)
    }))),
  }
}
