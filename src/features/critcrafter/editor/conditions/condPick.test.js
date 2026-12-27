// #941: the condition picker's highlight. A search always highlights its first row, even when that is the row
// the empty picker already showed first (Clumsy, the first of Common A–Z), so Enter applies it.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { CONDITIONS } from '../../engine/conditions/data.js'
import { highlight } from './condPick.js'

// The empty picker lists the common conditions A–Z; its first row is the one a name search cannot move.
const commonFirst = CONDITIONS.filter((c) => c.common).sort((a, b) => a.name.localeCompare(b.name))[0].id
const opened = { id: null, text: '' } // the dialog opened with nothing chosen

test('typing "clumsy" highlights Clumsy, the row the empty list already showed first', () => {
  assert.equal(commonFirst, 'clumsy')
  assert.equal(highlight({ text: 'clumsy', firstId: commonFirst, picked: opened }), 'clumsy')
  assert.equal(highlight({ text: 'clumsy', firstId: commonFirst, picked: null }), 'clumsy')
})

test('the highlight follows the first row when the search moves it ("fri" ranks Frightened first)', () => {
  assert.equal(highlight({ text: 'fri', firstId: 'frightened', picked: opened }), 'frightened')
})

test('a row clicked under the search stays highlighted, and so does the row a cleared search leaves', () => {
  assert.equal(highlight({ text: 'clumsy', firstId: 'clumsy', picked: { id: 'encumbered', text: 'clumsy' } }), 'encumbered')
  assert.equal(highlight({ text: '', firstId: 'clumsy', picked: { id: 'prone', text: '' } }), 'prone')
  assert.equal(highlight({ text: '', firstId: 'clumsy', picked: { id: 'frightened', text: 'fri' } }), 'frightened')
})

test('a search with no match clears the highlight, and Enter has nothing to apply', () => {
  assert.equal(highlight({ text: 'zzz', firstId: null, picked: opened }), null)
  assert.equal(highlight({ text: 'zzz', firstId: null, picked: { id: 'prone', text: '' } }), null)
})

test('the picker takes its highlight from the search, not from a watch on the first row object', () => {
  const src = readFileSync(fileURLToPath(new URL('./CondPicker.vue', import.meta.url)), 'utf8')
  assert.match(src, /import \{[^}]*\bhighlight\b[^}]*\} from '\.\/condPick\.js'/)
  assert.doesNotMatch(src, /watch\(first\b/)
})
