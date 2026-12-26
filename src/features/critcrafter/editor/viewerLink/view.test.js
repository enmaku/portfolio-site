import test, { beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { lib, nav, viewerUrl, addEntry, useStore } from '../library/library.js'
import { characterStore, STORES } from '../storage/characterStore.js'
import { memoryDatabase } from '../storage/database.js'
import { view, ro, isOwn, problem, setLink, saveCopy, useShareReader } from './view.js'

const theirs = 'a'.repeat(40)
const shared = { id: 's1', meta: { name: 'Wren Ashdown' }, choices: { level: 5, slots: [] } }
let shares, reads
beforeEach(() => {
  Object.assign(lib, { signedIn: true, openId: 'shared', openTabs: [], dirty: false })
  view.key = ''
  shares = new Map([[theirs, shared]])
  reads = []
  useShareReader(async (key) => { reads.push(key); const found = shares.get(key); if (found instanceof Error) throw found; return found ?? null })
})

test("someone else's character is read from its link and opens read-only", async () => {
  await setLink(theirs)
  assert.equal(ro.value, true)
  assert.equal(problem.value, false)
  assert.equal(isOwn.value, false)
  assert.equal(view.link, 'ok')
  assert.deepEqual([lib.shared.name, lib.shared.level, lib.shared.document], ['Wren Ashdown', 5, shared])
  assert.equal(lib.chars.some((c) => c.id === 'shared'), false)
})

test('a tab that shows the link already is left as it is, and a closed one reads again', async () => {
  await setLink(theirs)
  lib.openTabs = ['shared']
  await setLink(theirs)
  assert.equal(reads.length, 1)
  lib.openTabs = []
  await setLink(theirs)
  assert.equal(reads.length, 2)
})

test('a slower answer for an earlier link is dropped', async () => {
  let answer
  useShareReader((key) => (key === theirs ? new Promise((resolve) => { answer = resolve }) : Promise.resolve(null)))
  const first = setLink(theirs)
  await setLink('b'.repeat(40))
  answer(shared)
  await first
  assert.equal(view.link, 'gone')
  assert.equal(lib.shared.document, undefined)
})

test('your own link is yours, until you sign out', async () => {
  const mine = addEntry({ name: 'Ysolde', where: 'cloud', shareKey: theirs })
  await setLink(mine.shareKey)
  assert.equal(isOwn.value, true)
  lib.signedIn = false
  assert.equal(isOwn.value, false)
  assert.equal(problem.value, false)
})

test('a link that leads nowhere, or that nothing answers for, says which', async () => {
  await setLink('b'.repeat(40))
  assert.deepEqual([view.link, problem.value], ['gone', true])
  shares.set('c'.repeat(40), new Error('offline'))
  await setLink('c'.repeat(40))
  assert.deepEqual([view.link, problem.value], ['offline', true])
})

test('the link a character is shared with is the address of the viewer', () => {
  globalThis.location = { origin: 'https://example.test' }
  assert.equal(viewerUrl({ shareKey: theirs }), `https://example.test/projects/critcrafter/view/${theirs}`)
})

test('a saved copy takes the shared tab, with no link of its own in the browser', async () => {
  useStore(characterStore(memoryDatabase(STORES)))
  nav.write = ({ id, name, now }) => ({ document: { id, meta: { name, updatedAt: now }, choices: { level: 5, slots: [] } } })
  await setLink(theirs)
  lib.openTabs = ['shared']
  view.name = 'My Wren'
  await saveCopy('browser')
  const copy = lib.chars.find((c) => c.name === 'My Wren')
  assert.equal(copy.where, 'browser')
  assert.equal(copy.shareKey, null)
  assert.deepEqual(lib.openTabs, [copy.id])
})
