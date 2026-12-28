// A small IndexedDB: open, one transaction, close. `run(mode, work)` gives `work` the transaction's stores and answers with its
// result once everything is written; if `work` fails, nothing is.
const settled = (request) => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result)
  request.onerror = () => reject(request.error)
})
const wrap = (store) => ({
  get: (key) => settled(store.get(key)),
  all: () => settled(store.getAll()),
  keys: () => settled(store.getAllKeys()),
  put: (key, value) => settled(store.put(value, key)),
  delete: (key) => settled(store.delete(key)),
})

/** @param {string} name @param {string[]} stores @returns {(mode: 'readonly'|'readwrite', work: (stores: object) => Promise<any>) => Promise<any>} */
export function database(name, stores) {
  return async (mode, work) => {
    const opening = indexedDB.open(name, 1)
    opening.onupgradeneeded = () => { for (const s of stores) opening.result.createObjectStore(s) }
    const db = await settled(opening)
    try {
      const tx = db.transaction(stores, mode)
      const finished = new Promise((resolve, reject) => {
        tx.oncomplete = resolve
        tx.onabort = () => reject(tx.error)
      })
      finished.catch(() => {}) // a failed `work` is what gets reported
      let result
      try {
        result = await work(Object.fromEntries(stores.map((s) => [s, wrap(tx.objectStore(s))])))
      } catch (error) {
        try { tx.abort() } catch { /* already over */ }
        throw error
      }
      await finished
      return result
    } finally {
      db.close()
    }
  }
}

/** The same in memory, for tests. */
export function memoryDatabase(stores) {
  let data = Object.fromEntries(stores.map((s) => [s, new Map()]))
  let last = Promise.resolve()
  return (mode, work) => {
    const turn = last.then(async () => {
      const next = Object.fromEntries(stores.map((s) => [s, new Map(data[s])]))
      const result = await work(Object.fromEntries(stores.map((s) => [s, {
        get: async (key) => structuredClone(next[s].get(key)), all: async () => structuredClone([...next[s].values()]), keys: async () => [...next[s].keys()],
        put: async (key, value) => { next[s].set(key, structuredClone(value)) }, delete: async (key) => { next[s].delete(key) },
      }])))
      if (mode === 'readwrite') data = next
      return result
    })
    last = turn.catch(() => {})
    return turn
  }
}
