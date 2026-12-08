'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const {
  validateSheet,
  assertValidSheet,
  findSumInvariantViolations,
  assertSumInvariant,
  minimalSheet,
} = require('./schemaHelpers')

test('a minimal sheet validates against the schema', () => {
  const r = validateSheet(minimalSheet())
  assert.equal(r.valid, true, JSON.stringify(r.errors))
})

test('a sheet missing a required key is rejected', () => {
  const sheet = minimalSheet()
  delete sheet.stats
  assert.equal(validateSheet(sheet).valid, false)
  assert.throws(() => assertValidSheet(sheet), /stats/)
})

test('a sheet with a wrongly typed Stat value is rejected', () => {
  const sheet = minimalSheet()
  sheet.header.hp.value = 'eighty'
  assert.equal(validateSheet(sheet).valid, false)
})

test('sum invariant passes on a consistent sheet and names the offending path otherwise', () => {
  assert.deepEqual(findSumInvariantViolations(minimalSheet()), [])
  const sheet = minimalSheet()
  sheet.header.speed.value = 30
  const v = findSumInvariantViolations(sheet)
  assert.equal(v.length, 1)
  assert.equal(v[0].path, 'header.speed')
  assert.throws(() => assertSumInvariant(sheet), /header\.speed/)
})

test('function-side helpers accept every sample pet sheet and the sum invariant covers pet Stats', () => {
  const fs = require('node:fs')
  const path = require('node:path')
  const dir = path.join(__dirname, '../../../src/features/critcrafter/fixtures/pets')
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sheet.json'))
  assert.equal(files.length, 7)
  for (const f of files) {
    const sheet = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))
    assertValidSheet(sheet)
    assertSumInvariant(sheet)
  }
  const sheet = JSON.parse(fs.readFileSync(path.join(dir, 'sample-animalCompanion.sheet.json'), 'utf8'))
  sheet.pets[0].ac.value += 1
  assert.throws(() => assertSumInvariant(sheet), /pets\[0\]\.ac/)
})
