// What every place that keeps characters does (#752 runs its cloud store through the same checks).
import test from 'node:test'
import assert from 'node:assert/strict'
import { memoryDatabase } from './database.js'
import { characterStore, STORES, StorageError } from './characterStore.js'

const doc = (id, name = 'Brakka', level = 1) => ({ format: 'critcrafter-character', schemaVersion: 1, id, rules: { bundle: 'b' }, meta: { name, createdAt: 't0', updatedAt: 't1' }, choices: { level, slots: [{ id: 'class', level: 1, kind: 'pick', value: { id: 'class:fighter', name: 'Fighter' } }] } })
const fresh = () => characterStore(memoryDatabase(STORES))
const code = (promise) => promise.then(() => 'done', (e) => { assert.ok(e instanceof StorageError); return e.code })

test('a saved character is listed, and loads as it was saved', async () => {
  const s = fresh()
  assert.deepEqual(await s.list(), [])
  const entry = await s.save({ document: doc('a'), meta: { folder: 'Vaults' }, table: { hp: 3 } }, { expected: null })
  assert.deepEqual(entry.summary, { name: 'Brakka', level: 1, class: 'Fighter', ancestry: '', heritage: '' })
  assert.deepEqual([entry.id, entry.savedAt, entry.meta], ['a', 't1', { folder: 'Vaults' }])
  assert.deepEqual(await s.list(), [entry])
  assert.deepEqual(await s.load('a'), { document: doc('a'), table: { hp: 3 }, entry })
  assert.equal(await s.load('b'), null)
})

test('a save over a copy that changed or went away in the meantime is refused and writes nothing; without a revision it overwrites', async () => {
  const s = fresh()
  const first = await s.save({ document: doc('a') }, { expected: null })
  const second = await s.save({ document: doc('a', 'Two') }, { expected: first.revision })
  assert.notEqual(second.revision, first.revision)
  assert.equal(await code(s.save({ document: doc('a', 'Late'), table: { hp: 1 } }, { expected: first.revision })), 'conflict')
  assert.equal(await code(s.save({ document: doc('a', 'Late') }, { expected: null })), 'conflict')
  assert.deepEqual([(await s.load('a')).document.meta.name, (await s.load('a')).table], ['Two', null])
  await s.save({ document: doc('a', 'Late') })
  assert.equal((await s.load('a')).document.meta.name, 'Late')
  await s.remove('a')
  assert.equal(await code(s.save({ document: doc('a') }, { expected: second.revision })), 'conflict')
})

test('the owner\'s own data is merged, kept through a save, and does not count as a change', async () => {
  const s = fresh()
  const { revision } = await s.save({ document: doc('a'), meta: { folder: 'Vaults' }, table: { hp: 3 } })
  const entry = await s.setMeta('a', { autosave: false })
  assert.deepEqual([entry.revision, entry.meta], [revision, { folder: 'Vaults', autosave: false }])
  await s.save({ document: doc('a', 'B') }, { expected: revision })
  const now = await s.load('a')
  assert.deepEqual([now.entry.meta, now.table], [{ folder: 'Vaults', autosave: false }, { hp: 3 }])
  assert.equal(await s.setMeta('gone', { folder: 'x' }), null)
})

test('table state is kept on its own, merged, without a new revision', async () => {
  const s = fresh()
  const { revision } = await s.save({ document: doc('a'), table: { toy: 1 } })
  await s.setTable('a', { play: 2 })
  const now = await s.load('a')
  assert.deepEqual([now.table, now.entry.revision], [{ toy: 1, play: 2 }, revision])
  await s.setTable('gone', { play: 1 })
  assert.equal(await s.load('gone'), null)
})

test('removing a character takes everything of it', async () => {
  const s = fresh()
  await s.save({ document: doc('a'), table: {} })
  await s.save({ document: doc('b') })
  await s.remove('a'); await s.remove('a')
  assert.equal(await s.load('a'), null)
  assert.deepEqual((await s.list()).map((e) => e.id), ['b'])
})

test('a full or missing storage is told apart', async () => {
  const failing = (name) => characterStore(async () => { throw Object.assign(new Error(name), { name }) })
  assert.equal(await code(failing('QuotaExceededError').save({ document: doc('a') })), 'full')
  assert.equal(await code(failing('SecurityError').list()), 'unavailable')
})
