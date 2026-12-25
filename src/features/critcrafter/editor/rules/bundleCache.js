// The browser's copy of the bundle's files, as text by path. Paths carry a content hash, so an entry never goes stale; it is
// only dropped when the current bundle no longer uses it. Characters live in a database of their own, not here.
const DB_NAME = 'critcrafter-rules'
const STORE = 'files'

const settled = (request) => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result)
  request.onerror = () => reject(request.error)
})

/** Runs `work(store)` in one transaction and gives its result once the transaction is complete. */
async function inStore(mode, work) {
  const opening = indexedDB.open(DB_NAME, 1)
  opening.onupgradeneeded = () => opening.result.createObjectStore(STORE)
  const db = await settled(opening)
  try {
    const tx = db.transaction(STORE, mode)
    const finished = new Promise((resolve, reject) => {
      tx.oncomplete = resolve
      tx.onabort = () => reject(tx.error)
    })
    const [result] = await Promise.all([work(tx.objectStore(STORE)), finished])
    return result
  } finally {
    db.close()
  }
}

/** The files it has, by path; a missing one is left out. */
export const read = (paths) => inStore('readonly', async (store) => {
  const texts = await Promise.all(paths.map((path) => settled(store.get(path))))
  return new Map(paths.map((path, i) => [path, texts[i]]).filter(([, text]) => text !== undefined))
})

export const write = (path, text) => inStore('readwrite', (store) => settled(store.put(text, path)))

export const keepOnly = (paths) => inStore('readwrite', async (store) => {
  const keep = new Set(paths)
  const stale = (await settled(store.getAllKeys())).filter((path) => !keep.has(path))
  await Promise.all(stale.map((path) => settled(store.delete(path))))
})
