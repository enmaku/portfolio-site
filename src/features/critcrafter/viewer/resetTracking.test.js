// Reset tracking (#1009, F-secondary-03): the spec's one action that clears a character's table state,
// behind a confirm. The confirm is split from its button so it can be checked without a browser; the
// last test guards the wiring, which is the defect: the store had the action and no screen called it.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { RESET_TRACKING, confirmResetTracking } from './resetTracking.js'

const source = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8')

function fakeDialog() {
  const calls = []
  const dialog = (opts) => {
    const call = { opts, onOk: null }
    calls.push(call)
    return { onOk: (fn) => (call.onOk = fn) }
  }
  return { dialog, calls }
}

function harness() {
  const { dialog, calls } = fakeDialog()
  const seen = { resets: 0, notes: [] }
  confirmResetTracking({
    dialog,
    reset: () => (seen.resets += 1),
    notify: (message) => seen.notes.push(message),
  })
  return { calls, seen }
}

test('the confirm asks first: nothing is cleared until it is confirmed', () => {
  const { calls, seen } = harness()
  assert.equal(calls.length, 1)
  assert.equal(seen.resets, 0)
  assert.deepEqual(seen.notes, [])
})

test('the confirm names the action and can be cancelled', () => {
  const { calls } = harness()
  const { opts } = calls[0]
  assert.equal(opts.title, RESET_TRACKING.title)
  assert.equal(opts.message, RESET_TRACKING.message)
  assert.equal(opts.ok.label, RESET_TRACKING.ok)
  assert.ok(opts.cancel, 'a cancel, so nothing is cleared by a mistap')
  assert.equal(opts.focus, 'cancel', 'Cancel has focus, so a second Enter does not confirm')
  assert.equal(opts.dark, true)
})

test('what it clears is table state, in the viewer spec and domain terms', () => {
  assert.match(RESET_TRACKING.ok, /^Reset tracking$/)
  assert.match(RESET_TRACKING.message, /table state/i)
  assert.doesNotMatch(RESET_TRACKING.message, /hero/i)
})

test('the confirm lists everything the reset clears, pets included', () => {
  const { message } = RESET_TRACKING
  const parts = [
    /\bHP\b/,
    /\btemp HP\b/,
    /\bshield hit points\b/,
    /\bspell slots\b/,
    /\bfocus\b/,
    /\bconsumables\b/,
    /\bworn or held\b/,
    /\bpets\b/,
  ]
  for (const part of parts) assert.match(message, part)
})

test('confirming clears this character once and says so', () => {
  const { calls, seen } = harness()
  calls[0].onOk()
  assert.equal(seen.resets, 1)
  assert.deepEqual(seen.notes, [RESET_TRACKING.done])
})

test('one action on the Stats screen, wired to the store action behind the confirm', () => {
  const stats = source('../screens/StatsScreen.vue')
  assert.equal(stats.match(/<CritcrafterResetTracking\b/g)?.length, 1, 'Stats offers Reset tracking exactly once')

  const component = source('../components/CritcrafterResetTracking.vue')
  assert.match(component, /confirmResetTracking\(/)
  assert.match(component, /reset: \(\) => store\.resetTracking\(\)/)
  assert.match(component, /label="Reset tracking"/)
})
