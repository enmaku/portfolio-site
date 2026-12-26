import test from 'node:test'
import assert from 'node:assert/strict'
import { solve } from './search.js'

const fixed = (level, ranks) => ({ type: 'fixed', level, ranks })
const pick = (level, count, slot = `pick-${level}`) => ({ type: 'pick', level, slot, count })
const up = (level, among) => ({ type: 'increase', level, slot: `up-${level}`, among })

test('ties are front-loaded: most steps left, then highest final rank, then name', () => {
  const plan = solve([pick(1, 3), up(3), up(5), up(7)], { arcana: 3, athletics: 2, stealth: 1 })
  assert.deepEqual(plan.increases, { 'up-3': 'arcana', 'up-5': 'athletics', 'up-7': 'arcana' })
  assert.equal(plan.exact, true)
})

test('lookahead leaves an increase for the skill that can only take it later', () => {
  // Athletics could go up first, but master Arcana needs level 7 and only Arcana can go up at 3 and 5.
  const plan = solve([fixed(1, { arcana: 1, athletics: 1 }), up(3), up(5, ['athletics']), up(7)], { arcana: 3, athletics: 2 })
  assert.deepEqual(plan.increases, { 'up-3': 'arcana', 'up-5': 'athletics', 'up-7': 'arcana' })
})

test('a free pick is not spent on what a later grant trains', () => {
  const plan = solve([pick(1, 1), fixed(2, { arcana: 1 }), pick(5, 1)], { arcana: 1, society: 1, stealth: 1 })
  assert.deepEqual(plan.picks, { 'pick-1': ['society'], 'pick-5': ['stealth'] })
})

test('a prerequisite of a level puts the increase it needs first', () => {
  const need = { type: 'require', level: 3, meets: (rank) => rank('stealth') >= 2 }
  const plan = solve([fixed(1, { arcana: 1, stealth: 1 }), up(3), need, up(5)], { arcana: 2, stealth: 2 })
  assert.deepEqual(plan.increases, { 'up-3': 'stealth', 'up-5': 'arcana' })
})

test('picks the export leaves unmade stay empty', () => {
  const plan = solve([pick(1, 2), up(3)], { arcana: 1 })
  assert.deepEqual([plan.picks, plan.increases, plan.skipped, plan.exact], [{ 'pick-1': ['arcana'] }, {}, 2, true])
})

test('a rank with no legal plan is reported and the rest is still planned', () => {
  const plan = solve([pick(1, 2), up(3), up(5)], { arcana: 3, stealth: 2 })
  assert.deepEqual(plan.short, { arcana: 1 })
  assert.deepEqual(plan.increases, { 'up-3': 'arcana', 'up-5': 'stealth' })
})
