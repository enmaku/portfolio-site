import test, { beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { lib, nav, viewerUrl, addEntry, useStore, keepPlay, markChanged } from '../library/library.js'
import { characterStore, STORES } from '../storage/characterStore.js'
import { memoryDatabase } from '../storage/database.js'
import { view, ro, isOwn, problem, setLink, askCopy, saveCopy, useShareReader } from './view.js'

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

test('a character in a newer format says so, whatever else in it has changed', async () => {
  shares.set('d'.repeat(40), { schemaVersion: 999, shape: 'unknown' })
  await setLink('d'.repeat(40))
  assert.deepEqual([view.link, problem.value], ['newer', true])
})

test('play on a shared character is kept nowhere', async () => {
  const written = []
  const store = characterStore(memoryDatabase(STORES))
  useStore({ ...store, setTable: async (...args) => written.push(args), save: async (...args) => written.push(args) })
  nav.table = () => ({ play: { damage: 4 } })
  await setLink(theirs)
  keepPlay()
  markChanged()
  assert.deepEqual([written, lib.dirty], [[], false])
})

test('nothing can be copied before the character is there', async () => {
  useShareReader(() => new Promise(() => {}))
  setLink(theirs)
  askCopy()
  assert.equal(view.copying, false)
})

test('signing in for the copy, on your own link, makes none', async () => {
  const theirCloud = characterStore(memoryDatabase(STORES))
  const listed = [{ id: 'mine', savedAt: new Date().toISOString(), summary: { name: 'Ysolde', level: 5, class: '', ancestry: '', heritage: '' }, meta: { shareKey: theirs } }]
  const saved = []
  useStore(characterStore(memoryDatabase(STORES)), { ...theirCloud, list: async () => listed, save: async (...args) => saved.push(args) })
  lib.chars = []
  nav.write = ({ id, name, now }) => ({ document: { id, meta: { name, updatedAt: now }, choices: { level: 5, slots: [] } } })
  nav.cloudGate = () => true
  await setLink(theirs)
  view.name = 'Ysolde (2)'
  await saveCopy('cloud') // the account's characters aren't listed yet
  assert.deepEqual([saved, lib.chars.map((c) => c.id), isOwn.value], [[], ['mine'], true])
})

test('dismissing the sign-in for a cloud copy leaves the copy window with the name you typed', async () => {
  let asked = 0
  nav.cloudGate = () => { asked++; return false } // the Sign in window opens, the user closes it
  useStore(characterStore(memoryDatabase(STORES)))
  nav.write = ({ id, name, now }) => ({ document: { id, meta: { name, updatedAt: now }, choices: { level: 5, slots: [] } } })
  await setLink(theirs)
  lib.openTabs = ['shared']
  askCopy()
  view.name = 'My Wren'
  assert.equal(await saveCopy('cloud'), undefined)
  assert.deepEqual([asked, view.copying, view.name], [1, true, 'My Wren'])
  // Still open, so the user can go on here instead: the name typed is the one saved.
  await saveCopy('browser')
  assert.equal(lib.chars.find((c) => c.where === 'browser')?.name, 'My Wren')
  assert.equal(view.copying, false)
})

test('signing in goes on with the cloud copy as it was typed', async () => {
  let go = null
  nav.cloudGate = (then) => { if (go) return true; go = then; return false }
  useStore(characterStore(memoryDatabase(STORES)), characterStore(memoryDatabase(STORES)))
  nav.write = ({ id, name, now }) => ({ document: { id, meta: { name, updatedAt: now }, choices: { level: 5, slots: [] } } })
  await setLink(theirs)
  lib.openTabs = ['shared']
  askCopy()
  view.name = 'My Wren'
  await saveCopy('cloud')
  assert.equal(view.copying, true)
  await go()
  assert.equal(lib.chars.find((c) => c.name === 'My Wren')?.where, 'cloud')
  assert.equal(view.copying, false)
})
