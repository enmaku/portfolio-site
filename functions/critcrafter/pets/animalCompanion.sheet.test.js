'use strict'

/** Animal companions through the real sheet assembly (the pets/kinds hook): schema, sum invariant, warnings. */

const test = require('node:test')
const assert = require('node:assert/strict')
const { sheetFor, petWarnings } = require('./testUtil')
const { loadBuild, syntheticBuild } = require('../test/builds')

test('companion exports assemble into schema-valid cards with row keys numbered across pets and no warnings', async () => {
  for (const name of ['many-pets-oracle', 'animal-companions-mature', 'animal-companions-incredible']) {
    const sheet = await sheetFor(loadBuild(name))
    assert.deepEqual(petWarnings(sheet), [], name)
    const cards = sheet.pets.filter((p) => p.kind === 'animalCompanion')
    assert.equal(cards.length, loadBuild(name).pets.length)
    const keys = cards.flatMap((c) => [...c.skills, ...c.attacks, ...c.abilities].map((r) => r.key))
    assert.equal(new Set(keys).size, keys.length, `${name}: row keys are unique across pets`)
  }
  const sheet = await sheetFor(loadBuild('many-pets-oracle'))
  const widow = sheet.pets.find((p) => p.title === 'Giant Widow (Nyame)')
  assert.equal(widow.key, 'pets:giant-widow-nyame#1')
  assert.equal(widow.hp.value, 55)
})

test('unknown animal and unmatched barding surface as sheet warnings', async () => {
  const pet = (animal, armor = 'Unarmored') => ({ type: 'Animal Companion', name: animal, equipment: [], animal, mature: false, incredible: false, incredibleType: 'Nimble', specializations: [], armor })
  const sheet = await sheetFor(syntheticBuild({ level: 5, pets: [pet('Unicorn'), pet('Horse', 'Barding, Mythic')] }))
  assert.deepEqual(petWarnings(sheet).map((w) => w.code).sort(), ['barding_unknown', 'pet_animal_unknown'])
})
