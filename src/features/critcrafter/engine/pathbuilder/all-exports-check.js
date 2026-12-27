// Shared by the all-exports shards: compare each export's import differences with accepted-differences.json.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { loadBundleFromDisk } from '../../editor/rules/bundleFromDisk.js'
import { rulebookOf } from '../../rulebook.js'
import { exportFiles, readExport, differencesOf } from './all-exports.js'
import { REASONS, contextOf, reasonFor } from './accepted-reasons.js'

export const SHARDS = 24
const ACCEPTED = fileURLToPath(new URL('./accepted-differences.json', import.meta.url))
const accepted = JSON.parse(readFileSync(ACCEPTED, 'utf8'))

// Rough cost of an export: one that replans its apparitions and the larger class suites take longer.
const weightOf = (file) => /animist-03/.test(file) ? 26 : /animist-0[124]/.test(file) ? 5 : /kineticist/.test(file) ? 3 : 1

/** Assigned the same way by every shard: heaviest first, to the least loaded shard. */
export function shardFiles(index) {
  const files = exportFiles()
  assert.equal(files.length, 287, 'every committed export (261 Pathmuncher and 26 table/fixture exports) is checked')
  assert.equal(files.filter((f) => f.startsWith('pathmuncher/')).length, 261)
  assert.equal(files.filter((f) => f.startsWith('pathbuilder-exports/')).length, 26)
  const loads = Array(SHARDS).fill(0)
  const shards = Array.from({ length: SHARDS }, () => [])
  for (const file of [...files].sort((a, b) => weightOf(b) - weightOf(a) || a.localeCompare(b))) {
    let at = 0
    for (let i = 1; i < SHARDS; i++) if (loads[i] < loads[at]) at = i
    shards[at].push(file)
    loads[at] += weightOf(file)
  }
  return shards[index]
}

const normalized = (map) => Object.fromEntries(Object.keys(map).sort().map((reason) => [reason, [...map[reason]].sort()]))

export function runShard(index) {
  test(`all exports import with every difference explained (shard ${index + 1}/${SHARDS})`, async () => {
    assert.equal(accepted.version, 1)
    const book = rulebookOf(await loadBundleFromDisk())
    for (const file of shardFiles(index)) {
      const { build, items } = differencesOf(readExport(file), book)
      const ctx = contextOf({ file, build, items, book })
      const actual = {}
      const unexplained = []
      for (const item of items) {
        const reason = reasonFor(item, ctx)
        if (!reason) { unexplained.push(item); continue }
        ;(actual[reason] ??= []).push(item.sig)
      }
      if (unexplained.length) {
        assert.fail(`${file}: ${unexplained.length} unexplained difference(s):\n${unexplained.slice(0, 10).map((x) => `  ${x.kind} ${x.sig} ${JSON.stringify(x.why ?? '')}`).join('\n')}`)
      }
      for (const reason of Object.keys(actual)) assert.ok(REASONS[reason]?.citation?.trim(), `${file}: reason ${reason} needs a rules citation`)
      const got = normalized(actual)
      const want = normalized(accepted.exports[file] || {})
      if (JSON.stringify(got) !== JSON.stringify(want)) {
        const extra = []
        const stale = []
        for (const reason of new Set([...Object.keys(got), ...Object.keys(want)])) {
          const a = got[reason] || []
          const b = want[reason] || []
          for (const sig of a) if (!b.includes(sig)) extra.push(`${reason}: ${sig}`)
          for (const sig of b) if (!a.includes(sig)) stale.push(`${reason}: ${sig}`)
        }
        assert.fail(`${file}: differences changed.\nUnexplained (new):\n${extra.slice(0, 20).map((x) => `  ${x}`).join('\n') || '  (none)'}\nStale accepted:\n${stale.slice(0, 20).map((x) => `  ${x}`).join('\n') || '  (none)'}`)
      }
    }
  })
}
