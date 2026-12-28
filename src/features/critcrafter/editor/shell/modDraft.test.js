// #881: what the Edit modifier dialog saves, and what it must say before it does. The saved format keeps whole numbers, so the
// dialog cuts a typed fraction to one and shows the cut number; a note belongs to its modifier, so a 0 that removes the modifier
// must not take the note away quietly.
import test from 'node:test'
import assert from 'node:assert/strict'
import { modDraft } from './modDraft.js'

test('a whole number and its note save as typed, with nothing to warn about', () => {
  assert.deepEqual(modDraft(-2, ' cursed ring '), { amount: -2, note: 'cursed ring', warnings: [] })
  assert.deepEqual(modDraft('2', ''), { amount: 2, note: '', warnings: [] })
})

test('a fraction is cut to a whole number, and the dialog names what it saves', () => {
  assert.deepEqual(modDraft(1.5, ''), { amount: 1, note: '', warnings: ['Whole numbers only: 1.5 saves as 1.'] })
  assert.equal(modDraft(-1.9).amount, -1, 'a negative fraction cuts toward zero, as the store does')
  assert.deepEqual(modDraft('abc').warnings, ['Whole numbers only: abc saves as 0.'], 'words the field cannot hold save as 0')
})

test('a 0 modifier takes its note with it, and the dialog says so rather than losing it quietly', () => {
  assert.deepEqual(modDraft(0, 'table ruling'), {
    amount: 0,
    note: '',
    warnings: ['A 0 modifier is removed, so this note is not kept.'],
  })
  assert.equal(modDraft(0.5, 'table ruling').warnings.length, 2, 'both sayings appear when a fraction leaves nothing')
  assert.deepEqual(modDraft(0, '').warnings, [], 'a plain 0 asks for removal, which warns about nothing')
})

test('a blank field is a 0', () => {
  assert.deepEqual(modDraft('', 'why'), { amount: 0, note: '', warnings: ['A 0 modifier is removed, so this note is not kept.'] })
  assert.equal(modDraft(null).amount, 0)
})
