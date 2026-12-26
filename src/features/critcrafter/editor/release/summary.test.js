import test from 'node:test'
import assert from 'node:assert/strict'
import { affects, summaryLine } from './summary.js'

const none = { renamed: [], numbers: [], unresolved: [] }

test('an upgrade that changed nothing is not told', () => {
  assert.equal(affects(null), false)
  assert.equal(affects(none), false)
  assert.equal(affects({ ...none, numbers: null }), true)
  assert.equal(affects({ ...none, unresolved: ['Gone'] }), true)
})

test('the line counts what changed', () => {
  assert.equal(summaryLine({ renamed: [{}, {}], numbers: [{}, {}, {}], unresolved: [] }), 'Rules updated since this character was last saved: 2 renamed, 3 numbers changed')
  assert.equal(summaryLine({ renamed: [], numbers: null, unresolved: ['x'] }), "Rules updated since this character was last saved: 1 unresolved, numbers couldn't be compared")
})
