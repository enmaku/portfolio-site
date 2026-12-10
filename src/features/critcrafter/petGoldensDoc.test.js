import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const fixturesDocDir = path.join(here, '../../../docs/critcrafter/fixtures')
const exportsDir = path.join(fixturesDocDir, 'pathbuilder-exports')
const doc = fs.readFileSync(path.join(fixturesDocDir, 'pet-goldens.md'), 'utf8')

test('the pet worked-numbers doc names every committed export', () => {
  const names = fs
    .readdirSync(exportsDir)
    .filter((f) => f.endsWith('.json') && !f.endsWith('.answers.json'))
    .map((f) => f.replace(/\.json$/, ''))
  assert.ok(names.length > 0)
  assert.deepEqual(
    names.filter((n) => !doc.includes(`\`${n}\``)),
    [],
    'exports the worked-numbers doc never mentions',
  )
})

test('every row of a doc table that ends in a Tag column carries capture, rules or deviates', () => {
  const lines = doc.split('\n')
  let tagged = 0
  for (let i = 0; i < lines.length; i += 1) {
    if (!/^\| .* \| Tag \|( Why \|)?$/.test(lines[i])) continue
    for (let j = i + 2; j < lines.length && lines[j].startsWith('|'); j += 1) {
      const cells = lines[j].split(' | ')
      const cell = (/ Why \|$/.test(lines[i]) ? cells[cells.length - 2] : cells[cells.length - 1]).replace(/ \|$/, '').trim()
      assert.match(cell, /^(capture #\d+|rules|deviates: .+)/, `bad tag on: ${lines[j].slice(0, 80)}`)
      tagged += 1
    }
  }
  assert.ok(tagged > 100, `expected many tagged rows, found ${tagged}`)
})

test('every deviates tag names Pathbuilder\'s value', () => {
  const tags = [...doc.matchAll(/\| (deviates:[^|]*) \|/g)].map((m) => m[1])
  assert.ok(tags.length > 0)
  for (const t of tags) assert.match(t, /^deviates: Pathbuilder .+/, t)
})
