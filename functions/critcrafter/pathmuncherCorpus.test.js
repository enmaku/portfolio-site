'use strict'
// Smoke test over Pathmuncher's 261 real Pathbuilder exports (docs/critcrafter/fixtures/pathmuncher,
// refreshed by `npm run critcrafter:sync-pathmuncher-fixtures`). They come with no expected numbers,
// so this checks only that every export survives the handler: HTTP 200, a schema-valid sheet, every
// Stat's breakdown summing to its value, and nothing logged but the normal request line. Warnings are
// expected (unmatched names against the synthetic corpus, unsupported pets); their counts are printed
// as a diagnostic so a change in what the corpus triggers is visible.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { fakeReq, fakeRes, fakeLog } = require('./test/http')
const { memoryStore } = require('./test/memoryStore')
const { syntheticCorpus } = require('./test/syntheticCorpus')
const { validateSheet, findSumInvariantViolations } = require('./test/schemaHelpers')
const { createSheetHandler } = require('./index')

const dir = path.join(__dirname, '../../docs/critcrafter/fixtures/pathmuncher')
const exportsDir = path.join(dir, 'exports')
const source = JSON.parse(fs.readFileSync(path.join(dir, 'source.json'), 'utf8'))
const names = fs
  .readdirSync(exportsDir, { recursive: true })
  .map(String)
  .filter((f) => f.endsWith('.json'))
  .sort()
const pbExports = names.map((n) => JSON.parse(fs.readFileSync(path.join(exportsDir, n), 'utf8')))

test('the Pathmuncher corpus is all there', () => {
  assert.equal(names.length, source.exports, 'export count matches source.json; re-run the sync script')
  assert.ok(names.length > 200)
})

test('every Pathmuncher export comes back as a valid sheet', async (t) => {
  const log = fakeLog()
  const handler = createSheetHandler({
    store: memoryStore(syntheticCorpus(pbExports.map((e) => e.build))),
    log,
    now: () => new Date('2026-01-01T00:00:00.000Z'),
  })
  const failures = []
  const warningCounts = {}
  for (const [i, name] of names.entries()) {
    const res = fakeRes()
    try {
      await handler(fakeReq({ body: pbExports[i] }), res)
    } catch (err) {
      failures.push(`${name}: threw ${err.message}`)
      continue
    }
    if (res.statusCode !== 200) {
      failures.push(`${name}: HTTP ${res.statusCode} ${res.body.slice(0, 200)}`)
      continue
    }
    for (const w of res.json.warnings || []) warningCounts[w.code] = (warningCounts[w.code] || 0) + 1
    const { valid, errors } = validateSheet(res.json)
    if (!valid) failures.push(`${name}: schema ${JSON.stringify(errors.slice(0, 3))}`)
    const sums = findSumInvariantViolations(res.json)
    if (sums.length) failures.push(`${name}: breakdown sums ${JSON.stringify(sums.slice(0, 3))}`)
  }
  t.diagnostic(`warnings across the corpus: ${JSON.stringify(warningCounts)}`)
  // Every failure at once, so one run shows the whole picture.
  assert.deepEqual(failures, [])
  const unexpected = log.entries.filter((e) => e.message !== 'critcrafter.sheet')
  assert.deepEqual(unexpected.slice(0, 5), [])
})
