import test, { beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parse } from '@vue/compiler-dom'
import { lib, nav, viewerUrl, addEntry, useStore, keepPlay, markChanged } from '../library/library.js'
import { characterStore, STORES } from '../storage/characterStore.js'
import { memoryDatabase } from '../storage/database.js'
import { view, ro, isOwn, problem, setLink, askCopy, saveCopy, leaveLink, useShareReader } from './view.js'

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

test('"Go to my Library" on a link that shows nothing closes its tab (#997)', async () => {
  await setLink('b'.repeat(40))
  lib.openTabs = ['shared']
  lib.locks = { shared: 'reload' }
  let home = 0
  const was = nav.home
  nav.home = () => { home++ }
  leaveLink()
  nav.home = was
  assert.deepEqual([lib.openTabs, lib.locks, home], [[], {}, 1])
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

// #977: saving a copy of a shared character starts fresh: table state (HP, conditions, slots) belongs beside the
// character played on and is never part of a character document, so the copy opens at full hit points with no
// conditions or slot marks. The window said only that the copy does not follow later changes to the original, which
// reads as the opposite for the state the visitor was just playing with.
test('the Save a copy window says the copy starts fresh, without the table state', () => {
  const src = readFileSync(new URL('./ViewDialogs.vue', import.meta.url), 'utf8')
  const roots = parse(src.slice(src.indexOf('<template>') + 10, src.lastIndexOf('</template>'))).children
  const still = (n, name) => n.props.find((x) => x.type === 6 && x.name === name)?.value?.content
  const dialog = roots.find((n) => n.tag === 'q-dialog' && still(n, 'aria-label') === 'Save a copy')
  assert.ok(dialog, 'the Save a copy window is in ViewDialogs.vue')
  const said = []
  const say = (n) => {
    for (const c of n.children || []) {
      if (c.type === 2) said.push(c.content.trim())
      else if (c.type === 5) said.push(c.content.content.replaceAll("\\'", "'"))
      else if (c.type === 1) say(c)
    }
  }
  say(dialog)
  const words = said.join(' ')
  assert.match(words, /The copy is yours to edit\. It doesn't follow later changes to the original\./, 'what the copy is stays said')
  assert.match(words, /starts fresh/, 'the window says the copy starts fresh')
  assert.match(words, /no table state \(HP, conditions, slots\)/, 'it names what is dropped, in the words the Autosave setting uses')
  assert.match(words, /full hit points, with no conditions or slot marks/, 'and the table it opens at, which is what the copy showed without a hint')
})
