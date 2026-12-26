import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadBundleFromDisk } from '../src/features/critcrafter/editor/rules/bundleFromDisk.js'
import { automaticallyModelled, checkCoverage, groupsOf } from './critcrafter-coverage-lib.mjs'
import { readCoverage } from './critcrafter-coverage-io.mjs'

const entry = (id, category = 'feat', system = {}) => ({ id, category, name: id, system })
const check = (over) => checkCoverage({ entries: [], auto: new Set(), classified: [], pending: {}, baseline: new Set(), ...over })
const hand = (ids, as = 'no-numeric-effect', reason = 'read it') => [{ file: 'x.json', list: [{ as, reason, ids }] }]

test('an entry nobody has classified or listed fails, by name', () => {
  assert.deepEqual(check({ entries: [entry('feat:new')] }).problems, ['feat:new is not classified: modelled, no-numeric-effect or prose'])
  assert.deepEqual(check({ entries: [entry('feat:a'), entry('feat:b'), entry('feat:c')], auto: new Set(['feat:a']), classified: hand(['feat:b']), pending: { g: ['feat:c'] }, baseline: new Set(['feat:c']) }).problems, [])
})

test('the pending list may not grow, or keep what is classified or gone', () => {
  const entries = [entry('feat:a'), entry('feat:b')]
  const problems = check({ entries, auto: new Set(['feat:a']), pending: { g: ['feat:a', 'feat:b', 'feat:gone'] }, baseline: new Set(['feat:a', 'feat:gone']) }).problems
  assert.deepEqual(problems, [
    'feat:a is pending in g but already classified',
    'feat:b was added to the pending list (g), which may only shrink',
    'feat:gone is pending in g but is not in the rules bundle',
  ])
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

test('the report counts what each group has pending', () => {
  const entries = [entry('feat:a'), entry('feat:b'), entry('feat:c')]
  const pending = { 'class-fighter': ['feat:a', 'feat:b'], items: ['feat:c'] }
  assert.deepEqual(check({ entries, pending, baseline: new Set(['feat:a', 'feat:b', 'feat:c']) }).report, { 'class-fighter': 2, items: 1 })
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

test('entries are grouped by class, ancestry and category, as the content tickets are', () => {
  const group = groupsOf(bundle.entries)
  const of = (id) => group(bundle.entries.find((e) => e.id === id))
  assert.equal(of('class:fighter'), 'class-fighter')
  assert.equal(of('feat:vicious-swing'), 'class-fighter')
  assert.equal(of('feat:fighter-dedication'), 'class-fighter')
  assert.equal(of('ancestry:dwarf'), 'ancestry-dwarf')
  assert.equal(of('heritage:nephilim'), 'ancestry-nephilim')
  assert.equal(of('feat:toughness'), 'general-and-skill-feats')
  assert.equal(of('equipment:dagger'), 'items')
})

test('every entry of the published rules is classified or pending', async () => {
  const { problems } = checkCoverage({ entries: bundle.entries, auto: automaticallyModelled(bundle), ...(await readCoverage()) })
  assert.deepEqual(problems.slice(0, 20), [])
})
