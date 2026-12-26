// Moving between two places, here both in memory: what happens when a step fails, or its answer is lost.
import test, { beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { memoryDatabase } from './database.js'
import { characterStore, STORES, StorageError } from './characterStore.js'
import { moveCharacter, finishMoves } from './moveCharacter.js'

const doc = (name = 'Brakka', updatedAt = 't1') => ({ format: 'critcrafter-character', schemaVersion: 1, id: 'a', rules: { bundle: 'b' }, meta: { name, createdAt: 't0', updatedAt }, choices: { level: 1, slots: [] } })
const fresh = () => characterStore(memoryDatabase(STORES))
const down = () => { throw new StorageError('cloud') }

let kept, browser, cloud
beforeEach(async () => {
  kept = new Map()
  globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) }
  browser = fresh(); cloud = fresh()
  await browser.save({ document: doc(), meta: { folder: 'Vaults', autosave: false }, table: { play: { hp: 3 } } })
})
const where = async () => [!!await browser.load('a'), !!await cloud.load('a')]
const up = (target = cloud, source = browser) => moveCharacter('a', { from: 'browser', to: 'cloud', source, target, owner: 'ann' })
const finish = () => finishMoves({ browser, cloud, owner: 'ann' })
const notes = () => JSON.parse(kept.get('critcrafter-moves') || '{}')
const fails = (promise) => promise.then(() => assert.fail('moved'), (e) => [e.code, !!e.unsure])

test('a move takes the document, table state, folder and Autosave, and leaves nothing behind', async () => {
  await up()
  assert.deepEqual(await where(), [false, true])
  const there = await cloud.load('a')
  assert.deepEqual([there.document, there.table, there.entry.meta], [doc(), { play: { hp: 3 } }, { folder: 'Vaults', autosave: false }])
  assert.deepEqual(notes(), {})
})

test('a place that refuses the character leaves it where it was', async () => {
  assert.deepEqual(await fails(up({ ...cloud, save: async () => { throw new StorageError('limit') } })), ['limit', false])
  assert.deepEqual([await where(), notes()], [[true, false], {}])
})

test('a save that arrived with its answer lost is taken back', async () => {
  assert.deepEqual(await fails(up({ ...cloud, save: async (...a) => { await cloud.save(...a); down() } })), ['cloud', false])
  assert.deepEqual(await where(), [true, false])
})

test('one changed in the old place while it moved stays there, and nowhere else', async () => {
  const meanwhile = { ...browser, remove: async (id, o) => { await browser.save({ document: doc('Theirs') }); return browser.remove(id, o) } }
  assert.deepEqual(await fails(up(cloud, meanwhile)), ['conflict', false])
  assert.deepEqual(await where(), [true, false])
  assert.equal((await browser.load('a')).document.meta.name, 'Theirs')
})

test('one that is in the new place already is not touched', async () => {
  await cloud.save({ document: doc('Other') })
  assert.deepEqual(await fails(up()), ['conflict', false])
  assert.deepEqual([await where(), (await cloud.load('a')).document.meta.name], [[true, true], 'Other'])
})

test('a removal whose answer is lost counts as moved when the old copy is gone', async () => {
  await up()
  const lost = { ...cloud, remove: async (...a) => { await cloud.remove(...a); down() } }
  await moveCharacter('a', { from: 'cloud', to: 'browser', source: lost, target: browser, owner: 'ann' })
  assert.deepEqual(await where(), [true, false])
})

test('when the cloud stops answering half way, nothing is lost and the move is finished later', async () => {
  await up()
  let gone = false
  const source = { ...cloud, load: (id) => (gone ? down() : cloud.load(id)), remove: async () => { gone = true; down() } }
  assert.deepEqual(await fails(moveCharacter('a', { from: 'cloud', to: 'browser', source, target: browser, owner: 'ann' })), ['cloud', true])
  assert.deepEqual(await where(), [true, true])
  assert.equal(await finishMoves({ browser, cloud, owner: 'bob' }), false, 'another account waits')
  assert.equal(await finish(), true)
  assert.deepEqual([await where(), notes()], [[true, false], {}])
})

test('a move cut off with the copies apart keeps the one saved last', async () => {
  kept.set('critcrafter-moves', JSON.stringify({ a: { from: 'browser', to: 'cloud', owner: 'ann' } }))
  await cloud.save({ document: doc() })
  await browser.save({ document: doc('Newer', 't2') })
  await finish()
  assert.deepEqual([await where(), (await browser.load('a')).document.meta.name], [[true, false], 'Newer'])
})

test('a move that can\'t be checked waits', async () => {
  kept.set('critcrafter-moves', JSON.stringify({ a: { from: 'browser', to: 'cloud', owner: 'ann' } }))
  assert.equal(await finishMoves({ browser, cloud: { load: down }, owner: 'ann' }), false)
  assert.ok(notes().a)
  assert.deepEqual(await where(), [true, false])
})
