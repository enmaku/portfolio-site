import test, { beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { state, engine, openPreset, optionsFor, slotStatus, setPick, clearSlot, explain, undo, redo, revertTo, issues, todos } from './index.js'

const slot = (id) => state.slots.find((s) => s.id === id)
beforeEach(() => openPreset('levelup', 'Pip'))

test('opening a character fills the store and starts an empty undo stack', () => {
  assert.equal(state.ch.details.name, 'Pip')
  assert.equal(state.level, 5)
  assert.equal(state.history.length, 0)
  assert.equal(engine.value.byKey.ac.label, 'Armor Class')
  assert.equal(typeof engine.value.byKey.ac.value, 'number')
})

test('an open choice offers options, and picking one settles it', () => {
  assert.equal(slotStatus(slot('af5')), 'todo')
  assert.ok(todos.value.some((s) => s.id === 'af5'))
  const o = optionsFor(slot('af5')).find((x) => !x.disabled && x.name === 'Clever Improviser')
  assert.ok(o)
  setPick(slot('af5'), o.name)
  assert.equal(slot('af5').value, 'Clever Improviser')
  assert.equal(slotStatus(slot('af5')), 'ok')
})

test('undo, redo and revert walk the same stack', () => {
  setPick(slot('af5'), 'Clever Improviser')
  clearSlot(slot('cf4'))
  assert.equal(state.history.length, 2)
  undo()
  assert.equal(slot('cf4').value, 'Counterspell')
  redo()
  assert.ok(!slot('cf4').value)
  revertTo(0)
  assert.equal(slot('cf4').value, 'Counterspell')
  assert.ok(!slot('af5').value)
})

test('a pick whose prerequisite went away is flagged and explained', () => {
  assert.deepEqual(issues.value, [])
  setPick(slot('si3'), 'Arcana')
  const flagged = issues.value.map((s) => s.id)
  assert.ok(flagged.includes('sf4'), String(flagged)) // Battle Medicine needs trained Medicine
  assert.ok(explain(slot('sf4')))
})

test('a blank character starts at level 1 with nothing chosen', () => {
  openPreset('new', '')
  assert.equal(state.level, 1)
  assert.equal(slotStatus(slot('anc')), 'todo')
})
