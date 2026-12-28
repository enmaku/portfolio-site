import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { pathbuilderNumbers } from './numbers.js'

// A level 9 fighter: every save attribute +0, trained, so a save is 11 before bonuses.
const fighter = (res, mods = {}) => ({ level: 9, proficiencies: { fortitude: 2 }, armor: [{ worn: true, prof: 'heavy', res }], mods: { Fortitude: mods } })
const fortitude = (build) => pathbuilderNumbers(build)['save:fortitude']

test('a potency bonus and a resilient rune do not stack: only the higher counts (#991)', () => {
  assert.equal(fortitude(fighter('resilient', { 'Potency Bonus': 1 })).value, 12)
  assert.equal(fortitude(fighter('greaterResilient', { 'Potency Bonus': 2 })).value, 13)
  assert.equal(fortitude(fighter('resilient', { 'Potency Bonus': 2 })).value, 13)
})

// Pathbuilder's automatic bonus progression export writes only "Potency Bonus" lines for a save, while still listing the
// worn armor's resilient rune. A greater resilient rune (2) would outrank the potency bonus (1) if counted (#991).
test('under Automatic Bonus Progression a resilient rune counts for nothing, even above the potency bonus (#991)', () => {
  const build = { level: 17, proficiencies: { fortitude: 2 }, armor: [{ worn: true, prof: 'heavy', res: 'greaterResilient' }], mods: { Fortitude: { 'Potency Bonus': 1 }, Perception: { 'Potency Bonus': 1 } } }
  const save = pathbuilderNumbers(build)['save:fortitude']
  assert.equal(save.value, 20)
  assert.deepEqual(save.bonuses, ['Pathbuilder adds a +1 potency bonus'])
})

test('a resilient rune that Pathbuilder also lists as an item bonus counts once (#991)', () => {
  assert.equal(fortitude(fighter('resilient', { 'Item Bonus': 1 })).value, 12)
})

test('a resilient rune stacks with bonuses of other types', () => {
  assert.equal(fortitude(fighter('resilient', { 'Status Bonus': 1 })).value, 13)
})

test('only the bonus that counts is given as a reason', () => {
  assert.deepEqual(fortitude(fighter('resilient', { 'Potency Bonus': 1 })).bonuses, ['Pathbuilder adds a +1 potency bonus'])
  assert.deepEqual(fortitude(fighter('resilient')).bonuses, ['Pathbuilder adds +1 for a resilient rune'])
})

test('the Jack export: saves count the automatic bonus once', () => {
  const { build } = JSON.parse(readFileSync(new URL('../../../../../docs/critcrafter/fixtures/pathmuncher/exports/jack-necromancer9.json', import.meta.url)))
  const { bonuses } = pathbuilderNumbers(build)['save:fortitude']
  assert.deepEqual(bonuses, ['Pathbuilder adds a +1 potency bonus'])
})
