// #964 (F-pets-05): an optional row with no answer reads "Not chosen" and must look unanswered, and count in the
// Choices header, while staying optional (not a required todo).
import test, { before, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { loadBundleFromDisk } from '../rules/bundleFromDisk.js'
import { rules } from '../rules/rules.js'
import { openPreset } from '../store/index.js'
import { choicesFor, setChoice, unanswered, rowIcon, rowColor, choiceText, petUnansweredCount, petTodos, walkRows } from './pets.js'

const row = (pet, key) => choicesFor(pet).find((r) => r.key === key)

before(async () => { rules.bundle.value = await loadBundleFromDisk() })
beforeEach(() => openPreset('import', 'Tester'))

test('an empty Name row and an empty attack form look unanswered, not chosen', () => {
  const name = row('eidolon', 'name')
  const form = row('eidolon', 'form:primary')
  assert.equal(name.value, null)
  assert.equal(form.value, null)
  for (const r of [name, form]) {
    assert.equal(r.status, 'ok', 'still optional: not a required todo')
    assert.equal(unanswered(r), true)
    assert.equal(rowIcon(r), 'radio_button_unchecked')
    assert.equal(rowColor(r), 'warning')
    assert.equal(choiceText(r), 'Not chosen')
  }
  // Optional rows are not in the required todo list (they never block).
  assert.ok(!petTodos.value.some((r) => r.pet === 'eidolon' && ['name', 'form:primary'].includes(r.key)))
})

test('the Choices header count includes unanswered optional rows alongside required ones', () => {
  const rows = choicesFor('eidolon')
  const expected = rows.filter(unanswered).length
  const name = row('eidolon', 'name')
  const form = row('eidolon', 'form:primary')
  // Both empty optional rows, plus the required ones (Attribute spread, Primary attack).
  assert.ok(petUnansweredCount('eidolon') >= 4)
  assert.equal(petUnansweredCount('eidolon'), expected)
  assert.ok(rows.includes(name) && rows.includes(form))
  for (const r of rows) {
    if (r.kind === 'info') assert.equal(unanswered(r), false, `${r.key}: info rows are not choices`)
    if (r.status === 'planned') assert.equal(unanswered(r), false, `${r.key}: planned rows are not counted`)
  }
})

test('an answered row shows the green tick, and the count drops', () => {
  const before = petUnansweredCount('eidolon')
  setChoice('eidolon', 'name', 'Ember')
  setChoice('eidolon', 'form:primary', 'Jaws')
  for (const key of ['name', 'form:primary']) {
    const r = row('eidolon', key)
    assert.equal(unanswered(r), false)
    assert.equal(rowIcon(r), 'check')
    assert.equal(rowColor(r), 'positive')
    assert.equal(choiceText(r) === 'Not chosen', false)
  }
  assert.equal(petUnansweredCount('eidolon'), before - 2)
  // A pet whose name is already answered keeps its tick and is not counted for it.
  const named = row('companion', 'name')
  assert.equal(named.status, 'ok')
  assert.equal(unanswered(named), false)
  assert.equal(rowIcon(named), 'check')
  assert.equal(rowColor(named), 'positive')
  assert.ok(!choicesFor('companion').filter((r) => r.key === 'name').some(unanswered))
})

// #969 (F-pets-10): a specific familiar can leave more abilities a day than fit. The row must say the player has to
// remove one ("choose 2 of 3"); "choose more" points the wrong way. Under the limit it still asks for more, and at the
// limit it is answered.
test('more daily abilities than fit read "choose 2 of 3", not "choose more"', () => {
  setChoice('familiar', 'specific', 'Poppet')
  const r = row('familiar', 'abilities')
  assert.equal(r.label, 'Abilities today (3 of 2)')
  assert.equal(r.count, 2)
  assert.deepEqual(r.selected, ['Darkvision', 'Skilled', 'Cantrip Connection'])
  assert.equal(r.status, 'todo', 'still unfinished: one has to go')
  assert.equal(choiceText(r), 'Darkvision, Skilled, Cantrip Connection · choose 2 of 3')
})

test('fewer daily abilities than fit still read "choose more"', () => {
  setChoice('familiar', 'abilities', ['Darkvision'])
  const r = row('familiar', 'abilities')
  assert.equal(r.selected.length < r.count, true)
  assert.equal(choiceText(r), 'Darkvision · choose more')
})

test('exactly as many daily abilities as fit are answered', () => {
  const r = row('familiar', 'abilities')
  assert.equal(r.selected.length, r.count)
  assert.equal(r.status, 'ok')
  assert.equal(unanswered(r), false)
  assert.equal(choiceText(r), 'Darkvision, Skilled, Cantrip Connection')
})

// #1051 (F-pets-08): an information-only row is not a step of the level walk.
test('the level walk skips information-only rows, which stay listed on the card', () => {
  const listed = choicesFor('eidolon').map((r) => r.key)
  const walked = walkRows('eidolon').map((r) => r.key)
  for (const key of ['type', 'evolutions']) {
    assert.ok(listed.includes(key), `${key} is still listed`)
    assert.ok(!walked.includes(key), `${key} is not a step`)
  }
  assert.ok(walked.includes('attack:primary'), 'real choices are still steps')
})

// #1052 (F-pets-09): two takes of Skilled with one skill between them.
test('a skill taken twice over asks for a different one', () => {
  setChoice('familiar', 'abilities', ['Skilled', 'Skilled'])
  setChoice('familiar', 'skill:0', 'Arcana')
  setChoice('familiar', 'skill:1', 'Arcana')
  const r = row('familiar', 'skill:1')
  assert.equal(r.status, 'todo')
  assert.equal(choiceText(r), 'Arcana · choose a different skill')
})
