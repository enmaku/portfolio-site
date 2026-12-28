// The browser's copy of the bundle's files, as text by path. Paths carry a content hash, so an entry never goes stale; it is
// only dropped when the current bundle no longer uses it. Characters live in a database of their own (storage/), not here.
import { database } from '../storage/database.js'

const run = database('critcrafter-rules', ['files'])

/** The files it has, by path; a missing one is left out. */
export const read = (paths) => run('readonly', async ({ files }) => {
  const texts = await Promise.all(paths.map((path) => files.get(path)))
  return new Map(paths.map((path, i) => [path, texts[i]]).filter(([, text]) => text !== undefined))
})

export const write = (path, text) => run('readwrite', ({ files }) => files.put(path, text))

export const keepOnly = (paths) => run('readwrite', async ({ files }) => {
  const keep = new Set(paths)
  const stale = (await files.keys()).filter((path) => !keep.has(path))
  await Promise.all(stale.map((path) => files.delete(path)))
})
