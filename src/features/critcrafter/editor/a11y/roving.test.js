import test from 'node:test'
import assert from 'node:assert/strict'
import { nextRow, nextControl } from './roving.js'

test('up and down move one row and stop at the ends; Home and End jump', () => {
  assert.equal(nextRow('ArrowDown', 0, 3), 1)
  assert.equal(nextRow('ArrowDown', 2, 3), 2)
  assert.equal(nextRow('ArrowUp', 0, 3), 0)
  assert.equal(nextRow('Home', 2, 3), 0)
  assert.equal(nextRow('End', 0, 3), 2)
  assert.equal(nextRow('a', 0, 3), null)
})

test('from outside the rows, down enters at the first and up at the last', () => {
  assert.equal(nextRow('ArrowDown', -1, 3), 0)
  assert.equal(nextRow('ArrowUp', -1, 3), 2)
  assert.equal(nextRow('ArrowDown', -1, 0), null)
})

test('right goes through the controls inside a row, left comes back to the row itself (-1)', () => {
  assert.equal(nextControl('ArrowRight', -1, 2), 0)
  assert.equal(nextControl('ArrowRight', 1, 2), 1)
  assert.equal(nextControl('ArrowLeft', 0, 2), -1)
  assert.equal(nextControl('ArrowRight', -1, 0), null)
  assert.equal(nextControl('ArrowLeft', -1, 2), null)
})
