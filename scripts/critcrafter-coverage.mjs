#!/usr/bin/env node
/**
 * Fails on any rules entry that isn't classified, and reports what each group still has pending. Runs before every build.
 *
 *   npm run critcrafter:coverage               # check and report
 *   npm run critcrafter:coverage -- --prune    # first take classified and vanished entries off the pending lists
 */
import { loadBundleFromDisk } from '../src/features/critcrafter/editor/rules/bundleFromDisk.js'
import { automaticallyModelled, checkCoverage } from './critcrafter-coverage-lib.mjs'
import { prunePending, readCoverage } from './critcrafter-coverage-io.mjs'

const bundle = await loadBundleFromDisk()
const auto = automaticallyModelled(bundle)
const run = async () => checkCoverage({ entries: bundle.entries, auto, ...(await readCoverage()) })
if (process.argv.includes('--prune')) {
  const { byHand } = await run()
  const ids = new Set(bundle.entries.map((e) => e.id))
  console.log(`Taken off the pending lists: ${await prunePending((id) => auto.has(id) || byHand.has(id) || !ids.has(id))}`)
}
const { problems, report, byHand } = await run()
const total = Object.values(report).reduce((a, b) => a + b, 0)
console.log(`CritCrafter rules coverage: ${bundle.entries.length} entries, ${auto.size} modelled automatically, ${byHand.size} classified by hand, ${total} pending`)
for (const [group, n] of Object.entries(report)) console.log(`  ${String(n).padStart(5)}  ${group}`)
if (problems.length) {
  console.error(`\n${problems.length} problem(s):\n${problems.slice(0, 50).join('\n')}${problems.length > 50 ? '\n…' : ''}`)
  process.exit(1)
}
