import test, { beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { lib, viewerUrl } from '../library/library.js'
import { view, ro, isOwn, problem, setLink, saveCopy } from './view.js'

const theirs = '7f3ac21b'
beforeEach(() => { lib.signedIn = true; lib.openId = 'shared'; lib.openTabs = ['shared']; lib.dirty = false })

test("someone else's character opens read-only", () => {
  setLink(theirs)
  assert.equal(ro.value, true)
  assert.equal(problem.value, false)
  assert.equal(isOwn.value, false)
  assert.equal(lib.shared.name, 'Wren Ashdown')
})

test('your own link is yours, until you sign out', () => {
  const mine = lib.chars.find((c) => c.shareKey)
  setLink(mine.shareKey)
  assert.equal(isOwn.value, true)
  assert.equal(lib.shared.name, mine.name)
  lib.signedIn = false
  assert.equal(isOwn.value, false)
  assert.equal(problem.value, false)
})

test('a link that leads nowhere is a problem and names nobody of yours', () => {
  setLink('00000000')
  assert.equal(problem.value, true)
  assert.equal(view.link, 'gone')
})

test('the link a character is shared with is the address of the viewer', () => {
  globalThis.location = { origin: 'https://example.test' }
  assert.equal(viewerUrl({ shareKey: theirs }), 'https://example.test/projects/critcrafter/view/7f3ac21b')
})

test('a saved copy takes the shared tab, with no link of its own in the browser', () => {
  setLink(theirs)
  view.name = 'My Wren'
  saveCopy('browser')
  const copy = lib.chars.find((c) => c.name === 'My Wren')
  assert.equal(copy.where, 'browser')
  assert.equal(copy.shareKey, null)
  assert.deepEqual(lib.openTabs, [copy.id])
})
