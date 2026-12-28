// #955: the versatile grip control is announced in words, with one hand singular: never "2-handed grip: switch to 1 hands".
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { gripName, gripTip } from './gripText.js'

test('a two-handed grip offers to switch to one hand, in singular', () => {
  assert.equal(gripName('Staff of Healing', 2), 'Staff of Healing: two-handed grip: switch to one hand')
  assert.equal(gripTip(2), 'two-handed grip: tap to switch to one hand')
})

test('a one-handed grip offers to switch to two hands', () => {
  assert.equal(gripName('Staff of Healing', 1), 'Staff of Healing: one-handed grip: switch to two hands')
  assert.equal(gripTip(1), 'one-handed grip: tap to switch to two hands')
})

test('neither wording has a numeral beside "hand"', () => {
  for (const grip of [1, 2]) {
    assert.doesNotMatch(gripName('Staff', grip), /\d/)
    assert.doesNotMatch(gripTip(grip), /\d/)
  }
})

test('the grip control takes its names from gripText', () => {
  const src = readFileSync(fileURLToPath(new URL('./GripHands.vue', import.meta.url)), 'utf8')
  assert.match(src, /import \{[^}]*\bgripName\b[^}]*\bgripTip\b[^}]*\} from '\.\/gripText\.js'/)
  assert.match(src, /:aria-label="gripName\(fullName\(it\), it\.grip\)"/)
  assert.match(src, /<q-tooltip>\{\{ gripTip\(it\.grip\) \}\}<\/q-tooltip>/)
})
