import test from 'node:test'
import assert from 'node:assert/strict'
import { RULES } from './settingsRules.js'

const rule = (key) => RULES.find((r) => r.key === key)
// The levels a rule's copy names in brackets, as in "(3, 7, 11, 15, 19)".
const named = (text) => (text.match(/\(([\d,\s]+)\)/)?.[1] ?? '').split(',').map((n) => Number(n.trim())).filter(Boolean)

test('the Ancestry Paragon copy names the levels its slots are at: 3rd and every fourth level after', () => {
  const { text } = rule('ancestryParagon')
  assert.match(text, /1st level/)
  assert.match(text, /every fourth level after/)
  assert.doesNotMatch(text, /odd level/)
  assert.deepEqual(named(text), [3, 7, 11, 15, 19])
  // 5, 9, 13 and 17 are odd too, and get no slot, so each named level is four above the one before.
  for (const level of named(text)) assert.equal((level - 3) % 4, 0)
})

test('every settings rule has a name and a sentence of its own', () => {
  for (const r of RULES) {
    assert.ok(r.key && r.name && r.text, `${r.key} has a name and text`)
    assert.doesNotMatch(r.text, /^\s|\s$/)
  }
})
