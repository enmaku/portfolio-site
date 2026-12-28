// Where characters are kept. One interface for every place: this browser (browserStore), and the cloud, which gives the same functions
// over Firestore (#752). The Library talks to nothing else.
//
//   list()                                   → [Entry]
//   load(id)                                 → { document, table, entry }, or null
//   save({ document, meta?, table? }, { expected }?) → Entry
//        expected: the revision this was opened at, or null for a character that must be new. If the stored one is another by now, or gone,
//        it throws 'conflict' and writes nothing. Left out: overwrite whatever is there. `meta` is merged, a `table` left out stays.
//   setMeta(id, meta)                        → Entry | null   merged; the revision stays
//   setTable(id, table)                      merged into the table state, the revision stays; nothing for a character that is gone
//   remove(id, { expected }?)                no error when it is gone already. With `expected`, only that revision is removed:
//        if the stored one is another, or gone, it throws 'conflict'.
//
// Entry: { id, revision, savedAt (ISO), summary: { name, level, class, ancestry, heritage }, meta }
//   revision   an opaque text, another one at every save
//   meta       what belongs to the owner and not to the character: folder, autosave (later a share key, a Pathbuilder id). Never in the document.
//   table      table state (HP, conditions, slots spent), last write wins. Never in the document either.
// What goes wrong is a StorageError with a `code`: 'conflict', 'full', or 'unavailable' (no storage here, or no connection).
import { summaryOf } from '../../engine/index.js'
import { database } from './database.js'

export class StorageError extends Error {
  constructor(code, cause) { super(`Character storage: ${code}`, { cause }); this.name = 'StorageError'; this.code = code }
}
export const STORES = ['entries', 'documents', 'tables']

/** @param {ReturnType<typeof database>} run */
export function characterStore(run) {
  const go = async (mode, work) => {
    try { return await run(mode, work) } catch (error) {
      if (error instanceof StorageError) throw error
      throw new StorageError(error?.name === 'QuotaExceededError' ? 'full' : 'unavailable', error)
    }
  }
  return {
    list: () => go('readonly', ({ entries }) => entries.all()),
    load: (id) => go('readonly', async ({ entries, documents, tables }) => {
      const [entry, document, table] = await Promise.all([entries.get(id), documents.get(id), tables.get(id)])
      return entry && document ? { entry, document, table: table ?? null } : null
    }),
    save: ({ document, meta, table }, { expected } = {}) => go('readwrite', async ({ entries, documents, tables }) => {
      const old = await entries.get(document.id)
      if (expected !== undefined && (old?.revision ?? null) !== expected) throw new StorageError('conflict')
      const entry = { id: document.id, revision: crypto.randomUUID(), savedAt: document.meta.updatedAt, summary: summaryOf(document), meta: { ...old?.meta, ...meta } }
      await Promise.all([entries.put(entry.id, entry), documents.put(entry.id, document), ...(table === undefined ? [] : [tables.put(entry.id, table)])])
      return entry
    }),
    setMeta: (id, meta) => go('readwrite', async ({ entries }) => {
      const old = await entries.get(id)
      if (!old) return null
      const entry = { ...old, meta: { ...old.meta, ...meta } }
      await entries.put(id, entry)
      return entry
    }),
    setTable: (id, table) => go('readwrite', async ({ entries, tables }) => {
      if (await entries.get(id)) await tables.put(id, { ...await tables.get(id), ...table })
    }),
    remove: (id, { expected } = {}) => go('readwrite', async (stores) => {
      if (expected !== undefined && (await stores.entries.get(id))?.revision !== expected) throw new StorageError('conflict')
      await Promise.all(STORES.map((s) => stores[s].delete(id)))
    }),
  }
}

export const browserStore = characterStore(database('critcrafter-characters', STORES))
