'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { EXPORT_NAMES } = require('./builds')

const exportsDir = path.join(__dirname, '../../../docs/critcrafter/fixtures/pathbuilder-exports')

test('EXPORT_NAMES is every committed export, read from the exports directory', () => {
  const onDisk = fs
    .readdirSync(exportsDir)
    .filter((f) => f.endsWith('.json') && !f.endsWith('.answers.json'))
    .map((f) => f.replace(/\.json$/, ''))
  assert.ok(onDisk.length > 8, 'the directory holds more than the original hard-coded eight')
  assert.deepEqual([...EXPORT_NAMES].sort(), onDisk.sort())
})
