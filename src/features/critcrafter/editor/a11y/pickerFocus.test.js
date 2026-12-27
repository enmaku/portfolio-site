// #1026: the focus a picker's list needs to land on the row the selection moved to, while the list keeps it for itself.
import test from 'node:test'
import assert from 'node:assert/strict'
import { claimFocus } from './pickerFocus.js'

function harness(found = []) {
  const doc = { activeElement: null }
  const frames = []
  const frame = (cb) => { frames.push(cb) }
  const flush = () => { while (frames.length) frames.shift()() }
  const row = (name) => ({ name, focus() { doc.activeElement = this } })
  return { doc, frame, frames, flush, row, found }
}

test('the row is focused as soon as the list has rendered it', () => {
  const h = harness()
  const last = h.row('last')
  let renders = 2
  claimFocus(() => (renders-- > 0 ? null : last), { doc: h.doc, frame: h.frame })
  assert.equal(h.doc.activeElement, null, 'nothing to focus yet')
  h.flush()
  assert.equal(h.doc.activeElement, last)
})

test('a list that takes the focus back gets asked again, then it keeps', () => {
  const h = harness()
  const list = { name: 'list' }
  let steals = 2
  const last = {
    name: 'last',
    focus() {
      if (steals > 0) { steals -= 1; h.doc.activeElement = list; return }
      h.doc.activeElement = this
    }
  }
  claimFocus(() => last, { doc: h.doc, frame: h.frame })
  assert.equal(h.doc.activeElement, list, 'the list kept it the first time')
  h.flush()
  assert.equal(h.doc.activeElement, last)
  assert.equal(h.frames.length, 0, 'no frame is asked for once the focus stays')
})

test('the focus stops on the row: no further frames are asked for', () => {
  const h = harness()
  const last = h.row('last')
  claimFocus(() => last, { doc: h.doc, frame: h.frame })
  assert.equal(h.doc.activeElement, last)
  assert.equal(h.frames.length, 0)
})

test('when the row never arrives it gives up instead of asking forever', () => {
  const h = harness()
  let asked = 0
  claimFocus(() => { asked += 1; return null }, { doc: h.doc, frame: h.frame, tries: 3 })
  h.flush()
  assert.equal(asked, 3)
  assert.equal(h.frames.length, 0)
})
