import test from 'node:test'
import assert from 'node:assert/strict'
import { loreName } from './lores.js'

test('a typed Lore gets its full name, and a known one its own spelling', () => {
  assert.equal(loreName(' clockwork '), 'clockwork Lore')
  assert.equal(loreName('Clockwork LORE'), 'Clockwork Lore')
  assert.equal(loreName('warfare', ['Warfare Lore']), 'Warfare Lore')
  assert.equal(loreName('  '), '')
})
