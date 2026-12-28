import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadBundleFromDisk } from '../src/features/critcrafter/editor/rules/bundleFromDisk.js'
import { automaticallyModelled, checkCoverage } from './critcrafter-coverage-lib.mjs'
import { readCoverage } from './critcrafter-coverage-io.mjs'

const entry = (id, category = 'feat', system = {}) => ({ id, category, name: id, system })
const check = (over) => checkCoverage({ entries: [], auto: new Set(), classified: [], ...over })
const hand = (ids, as = 'no-numeric-effect', reason = 'read it') => [{ file: 'x.json', list: [{ as, reason, ids }] }]

test('an entry nobody has classified fails, by name', () => {
  assert.deepEqual(check({ entries: [entry('feat:new')] }).problems, ['feat:new is not classified: modelled, no-numeric-effect or prose'])
  assert.deepEqual(check({ entries: [entry('feat:a'), entry('feat:b')], auto: new Set(['feat:a']), classified: hand(['feat:b']) }).problems, [])
})

test('a hand classification needs a known kind, a reason, an entry and only one place', () => {
  const entries = [entry('feat:a'), entry('feat:b'), entry('feat:c'), entry('feat:d', 'feat', { actionType: { value: 'action' } })]
  const list = [
    { as: 'fine', reason: 'x', ids: ['feat:a'] },
    { as: 'modelled', reason: ' ', ids: ['feat:b'] },
    { as: 'prose', reason: 'x', ids: ['feat:c', 'feat:d', 'feat:nope'] },
    { as: 'modelled', reason: 'x', ids: ['feat:d'] },
  ]
  assert.deepEqual(check({ entries, classified: [{ file: 'x.json', list }] }).problems.filter((p) => !p.includes('is not classified')), [
    'x.json: feat:a has an unknown classification "fine"',
    'x.json: feat:b has no reason',
    'x.json: feat:c is not an activity, so it can’t be prose',
    'x.json: feat:nope is not in the rules bundle',
    'x.json: feat:d is classified twice',
  ])
})

const bundle = await loadBundleFromDisk()

test('modelled by itself: every rule element applies, and the text grants nothing they leave out', () => {
  const auto = automaticallyModelled(bundle)
  for (const id of ['feat:toughness', 'feat:vicious-swing']) assert.ok(auto.has(id), id)
  // Teaches the Cackle hex in its text alone.
  assert.ok(!auto.has('feat:cackle'))
  // Nothing to show the engine does anything with it.
  assert.ok(!auto.has('spell:fireball'))
  for (const e of bundle.entries) if (!e.system?.rules?.length || ['condition', 'spell', 'action', 'creature', 'familiarAbility'].includes(e.category)) assert.ok(!auto.has(e.id), e.id)
  // Sets a flag nothing may read; a class's own rules say little about its progression.
  for (const id of ['ancestry:surki', 'class:fighter']) assert.ok(!auto.has(id), id)
  // Its DC is one the sheet doesn't list.
  assert.ok(!auto.has('classFeature:powerful-alchemy'))
})

test('every entry of the published rules is classified', async () => {
  const { problems } = checkCoverage({ entries: bundle.entries, auto: automaticallyModelled(bundle), ...(await readCoverage()) })
  assert.deepEqual(problems.slice(0, 20), [])
})
