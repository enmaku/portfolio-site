// #940: the condition picker's search ranking. The hint's example "fri 2" must pick Frightened 2, not Friendly.
import test from 'node:test'
import assert from 'node:assert/strict'
import { CONDITIONS } from '../../engine/conditions/data.js'
import { parseConditionQuery, rankConditions } from './condSearch.js'

const ids = (list) => list.map((c) => c.id)
const named = (text) => CONDITIONS.filter((c) => c.name.toLowerCase().includes(text))

test('"fri 2" parses to a name and value, and ranks Frightened first', () => {
  assert.deepEqual(parseConditionQuery('fri 2'), { text: 'fri', n: 2 })
  assert.deepEqual(ids(rankConditions(named('fri'), 'fri')), ['frightened', 'friendly', 'unfriendly'])
})

test('an exact name beats a prefix and a prefix beats a substring', () => {
  assert.deepEqual(ids(rankConditions([{ id: 'frier', name: 'Frier' }, { id: 'fri', name: 'Fri', common: true }, { id: 'unfri', name: 'Unfri' }], 'fri')), ['fri', 'frier', 'unfri'])
  assert.deepEqual(ids(rankConditions(named('friendly'), 'friendly')), ['friendly', 'unfriendly'])
})

test('"clumsy 3" picks Clumsy over a summary-only Clumsy match, and empty search stays A–Z', () => {
  assert.deepEqual(parseConditionQuery('clumsy 3'), { text: 'clumsy', n: 3 })
  const list = [{ id: 'encumbered', name: 'Encumbered' }, { id: 'clumsy', name: 'Clumsy', common: true }]
  assert.deepEqual(ids(rankConditions(list, 'clumsy')), ['clumsy', 'encumbered'])
  assert.deepEqual(ids(rankConditions([{ id: 'prone', name: 'Prone' }, { id: 'blinded', name: 'Blinded' }], '')), ['blinded', 'prone'])
})
