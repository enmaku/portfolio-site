'use strict'
// Test helpers for the pet golden tests: read a card the way a golden entry in
// docs/critcrafter/fixtures/pet-goldens.md states it.
const assert = require('node:assert/strict')

const val = (s) => (s ? s.value : null)
const speeds = (c) => Object.fromEntries(c.speeds.map((s) => [s.type, s.feet]))
const skill = (c, name) => val(c.skills.find((s) => s.name === name).bonus)
const strike = (c, name) => c.attacks.find((a) => a.name === name)

/** Assert a card against a golden: { hp, ac, perception, saves: [f, r, w], strikes: { name: [bonus, damage] }, skills, speeds, size, mods }. */
function assertGolden(c, g) {
  if (g.hp !== undefined) assert.equal(val(c.hp), g.hp, 'hp')
  if (g.ac !== undefined) assert.equal(val(c.ac), g.ac, 'ac')
  if (g.perception !== undefined) assert.equal(val(c.perception), g.perception, 'perception')
  if (g.saves) assert.deepEqual([val(c.saves.fortitude), val(c.saves.reflex), val(c.saves.will)], g.saves, 'saves')
  for (const [name, [bonus, damage]] of Object.entries(g.strikes || {})) {
    assert.equal(val(strike(c, name).bonus), bonus, `${name} bonus`)
    assert.equal(strike(c, name).damage, damage, `${name} damage`)
  }
  for (const [name, v] of Object.entries(g.skills || {})) assert.equal(skill(c, name), v, name)
  if (g.speeds) assert.deepEqual(speeds(c), g.speeds, 'speeds')
  if (g.size) assert.equal(c.size, g.size, 'size')
  if (g.mods) assert.deepEqual(c.abilityMods.map((a) => a.mod), g.mods, 'ability mods')
}

module.exports = { val, speeds, skill, strike, assertGolden }
