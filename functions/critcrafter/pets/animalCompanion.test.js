'use strict'

/**
 * Animal companion cards (#615). Every literal below quotes the Value column of an entry in
 * docs/critcrafter/fixtures/pet-goldens.md (section 1); the comment on each test names the entry.
 * The seam is buildAnimalCompanionCards(build, opts) -> { cards, warnings }.
 */

const test = require('node:test')
const assert = require('node:assert/strict')
const { buildAnimalCompanionCards } = require('./animalCompanion')
const { loadBuild } = require('../test/builds')

const { val, speeds, skill, strike } = require('./goldenHelpers')

test('goldens 1.1: Oracle 7 young companions (capture #510)', () => {
  const { cards, warnings } = buildAnimalCompanionCards(loadBuild('many-pets-oracle'))
  assert.deepEqual(warnings, [])
  assert.deepEqual(cards.map((c) => c.title), ['Giant Widow (Nyame)', 'Orb Weaver (Asase)', 'Obaara'])
  assert.deepEqual(cards.map((c) => c.subtitle), ['Young Scorpion', 'Young Beetle', 'Young Riding Tarantula'])
  assert.deepEqual(cards.map((c) => c.key), ['pets:giant-widow-nyame#1', 'pets:orb-weaver-asase#1', 'pets:obaara#1'])

  const [scorpion, beetle, tarantula] = cards
  // Giant Widow (Nyame): Young Scorpion
  assert.equal(val(scorpion.hp), 55)
  assert.equal(val(scorpion.ac), 22)
  assert.equal(val(scorpion.perception), 10)
  assert.deepEqual([val(scorpion.saves.fortitude), val(scorpion.saves.reflex), val(scorpion.saves.will)], [10, 12, 10])
  assert.equal(val(strike(scorpion, 'stinger').bonus), 12)
  assert.equal(strike(scorpion, 'stinger').damage, '1d6+3 piercing plus 1d4 poison')
  assert.equal(val(strike(scorpion, 'pincer').bonus), 12)
  assert.equal(strike(scorpion, 'pincer').damage, '1d6+3 slashing')
  assert.deepEqual(speeds(scorpion), { land: 30 })
  assert.equal(scorpion.size, 'Small')
  assert.deepEqual(scorpion.abilityMods.map((a) => a.mod), [3, 3, 1, -4, 1, 0])
  assert.equal(skill(scorpion, 'Stealth'), 12)
  assert.equal(skill(scorpion, 'Survival'), 1)
  // Orb Weaver (Asase): Young Beetle
  assert.equal(val(beetle.hp), 71)
  assert.equal(val(beetle.ac), 20)
  assert.deepEqual([val(beetle.saves.fortitude), val(beetle.saves.reflex), val(beetle.saves.will)], [12, 10, 10])
  assert.equal(strike(beetle, 'mandible').damage, '1d8+3 piercing')
  assert.equal(strike(beetle, 'foot').damage, '1d6+3 bludgeoning')
  assert.equal(beetle.size, 'Medium or Large')
  assert.equal(skill(beetle, 'Survival'), 10)
  // Obaara: Young Riding Tarantula (finesse: Dex attack)
  assert.equal(val(tarantula.hp), 53)
  assert.equal(val(tarantula.perception), 11)
  assert.equal(val(strike(tarantula, 'fangs').bonus), 12)
  assert.equal(strike(tarantula, 'fangs').damage, '1d6+2 piercing plus 1d4 poison')
  assert.equal(strike(tarantula, 'leg').damage, '1d4+2 piercing')
  assert.deepEqual(speeds(tarantula), { land: 30, climb: 30 })
  assert.equal(tarantula.size, 'Large')
  assert.equal(skill(tarantula, 'Acrobatics'), 12)
  assert.equal(skill(tarantula, 'Athletics'), 11)
  assert.equal(skill(tarantula, 'Intimidation'), 0)
  assert.deepEqual(tarantula.credit, { source: 'Pathfinder: Howl of the Wild', license: 'ORC' })
  assert.deepEqual(scorpion.equipment, [{ name: 'Hosteling Statuette', qty: 1 }])
})
