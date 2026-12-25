import test from 'node:test'
import assert from 'node:assert/strict'
import { isReactive } from 'vue'
import { createRules, progressText } from './rules.js'

const settle = () => new Promise((r) => setTimeout(r, 0))
/** A loader whose calls are answered by hand. */
function byHand() {
  const calls = []
  const load = (onProgress) => new Promise((resolve, reject) => { calls.push({ onProgress, resolve, reject }) })
  return { calls, load }
}

test('progress reads in megabytes', () => {
  assert.equal(progressText({ done: 2_100_000, total: 4_800_000 }), 'Downloading rules: 2.1 of 4.8 MB')
  assert.equal(progressText({ done: 0, total: 40_000 }), 'Downloading rules: 0.0 of 0.1 MB')
})

test('starting twice loads once, and the bundle stays plain data', async () => {
  const { calls, load } = byHand()
  const rules = createRules(load)
  rules.start(); rules.start()
  assert.equal(calls.length, 1)
  assert.equal(rules.ready.value, false)
  calls[0].onProgress({ done: 1, total: 2 })
  assert.deepEqual({ ...rules.state.progress }, { done: 1, total: 2 })
  const bundle = { bundle: '1-x', entries: [{ id: 'feat:a' }], aliases: [] }
  calls[0].resolve(bundle); await settle()
  assert.equal(rules.ready.value, true)
  assert.equal(rules.bundle.value, bundle)
  assert.ok(!isReactive(rules.bundle.value.entries))
  rules.start()
  assert.equal(calls.length, 1)
})

test('a failure is shown until Retry, which can succeed', async (t) => {
  t.mock.method(console, 'error', () => {})
  const { calls, load } = byHand()
  const rules = createRules(load)
  rules.start(); calls[0].onProgress({ done: 1, total: 2 })
  calls[0].reject(new TypeError('Failed to fetch')); await settle()
  assert.equal(rules.state.failed, 'download')
  assert.equal(rules.state.progress, null)
  rules.start()
  assert.equal(rules.state.failed, '')
  calls[1].resolve({ bundle: '1-x' }); await settle()
  assert.equal(rules.ready.value, true)
})

test('a bundle this editor is too old to read asks for a reload', async (t) => {
  t.mock.method(console, 'error', () => {})
  const { calls, load } = byHand()
  const rules = createRules(load)
  rules.start(); calls[0].reject(Object.assign(new Error('newer'), { code: 'newer-schema' })); await settle()
  assert.equal(rules.state.failed, 'newer-schema')
})
