'use strict'

/**
 * Table sweep (#615): every animal companion row at levels 1 to 20, for every supported maturity,
 * incredible type and specialization. Schema-valid, sum invariant, no NaN or null where a number is
 * expected, and no number lower at a higher level. Spec: SPEC.md, Tests.
 */

const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs')
const { buildAnimalCompanionCards } = require('./animalCompanion')
const { syntheticBuild } = require('../test/builds')
const { assertValidSheet, findSumInvariantViolations } = require('../test/schemaHelpers')
const animals = require('../data/pets/animal-companions.json')

const sample = JSON.parse(fs.readFileSync(
  path.join(__dirname, '../../../src/features/critcrafter/fixtures/pets/sample-animalCompanion.sheet.json'), 'utf8'))

const INCREDIBLE_TYPES = ['Nimble', 'Savage', 'Indomitable', 'Genie-Touched (Djinni)', 'Genie-Touched (Efreeti)', 'Genie-Touched (Marid)', 'Genie-Touched (Shaitan)']
const SPECS = [
  'Ambusher', 'Bully', 'Daredevil', 'Racer', 'Racer (Swimming)', 'Racer (Flying)', 'Tracker', 'Wrecker', 'Deep Diver', 'Steadfast Strider',
  'Wildfire Scorcher', 'Wind Chaser - Land', 'Auspice', 'Peerless Mascot', 'Shade', 'Spirit-blessed',
]

const variants = []
for (const row of animals.rows) {
  const mk = (label, over) => variants.push({ label: `${row.name}: ${label}`, entry: { type: 'Animal Companion', name: row.name, equipment: [], animal: row.name, mature: true, incredible: false, incredibleType: 'Nimble', specializations: [], armor: 'Unarmored', ...over } })
  mk('young', { mature: false })
  mk('mature', {})
  for (const t of INCREDIBLE_TYPES) mk(t, { incredible: true, incredibleType: t })
  mk('mature + Light Barding', { armor: 'Barding, Light' })
  for (const s of SPECS) mk(`Savage + ${s}`, { incredible: true, incredibleType: 'Savage', specializations: [s] })
  mk('Nimble + two specializations', { incredible: true, incredibleType: 'Nimble', specializations: ['Ambusher', 'Racer'], armor: 'Barding, Heavy (Large)' })
}

const numbers = (c) => {
  const out = { hp: c.hp.value, ac: c.ac.value, perception: c.perception.value }
  for (const [k, s] of Object.entries(c.saves)) out[`save.${k}`] = s.value
  for (const s of c.skills) out[`skill.${s.name}`] = s.bonus.value
  for (const a of c.attacks) out[`attack.${a.name}`] = a.bonus.value
  return out
}

function stats(c) {
  return [c.hp, c.ac, c.perception, ...Object.values(c.saves), ...c.skills.map((s) => s.bonus), ...c.attacks.map((a) => a.bonus)]
}

test('sweep: every row, advancement and level is numeric, sum-invariant and never lower at a higher level', () => {
  assert.ok(variants.length > 3000)
  const byLevel = new Map()
  for (let level = 1; level <= 20; level++) {
    byLevel.set(level, variants.map((v) => {
      const { cards, warnings } = buildAnimalCompanionCards(syntheticBuild({ level, pets: [v.entry] }))
      assert.deepEqual(warnings, [], v.label)
      return cards[0]
    }))
  }
  variants.forEach((v, i) => {
    let prev = null
    for (let level = 1; level <= 20; level++) {
      const c = byLevel.get(level)[i]
      for (const s of stats(c)) {
        assert.ok(Number.isInteger(s.value), `${v.label} L${level}: ${JSON.stringify(s)}`)
        assert.equal(s.breakdown.reduce((n, l) => n + l.amount, 0), s.value, `${v.label} L${level} breakdown sum`)
        assert.ok(s.breakdown.every((l) => Number.isInteger(l.amount)), v.label)
      }
      for (const a of c.attacks) assert.ok(a.damage && !/NaN|undefined/.test(a.damage), `${v.label} damage ${a.damage}`)
      for (const sp of c.speeds) assert.ok(Number.isInteger(sp.feet) && sp.feet > 0, `${v.label} speed`)
      assert.ok(c.size && !/undefined/.test(c.size), `${v.label} size ${c.size}`)
      const now = numbers(c)
      if (prev) for (const [k, n] of Object.entries(now)) assert.ok(n >= prev[k], `${v.label}: ${k} fell from ${prev[k]} to ${n} at level ${level}`)
      prev = now
    }
  })
  const exampleLevels = [1, 10, 20]
  for (const level of exampleLevels) {
    for (let from = 0; from < variants.length; from += 500) {
      const pets = byLevel.get(level).slice(from, from + 500)
      const sheet = { ...sample, pets }
      assertValidSheet(sheet)
      assert.deepEqual(findSumInvariantViolations(sheet), [])
    }
  }
})
