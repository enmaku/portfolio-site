#!/usr/bin/env node
/**
 * Fails on any rules entry that isn't classified. Runs before every build.
 *
 *   npm run critcrafter:coverage               # check and report
 */
import { loadBundleFromDisk } from '../src/features/critcrafter/editor/rules/bundleFromDisk.js'
import { automaticallyModelled, checkCoverage } from './critcrafter-coverage-lib.mjs'
import { readCoverage } from './critcrafter-coverage-io.mjs'

const bundle = await loadBundleFromDisk()
const auto = automaticallyModelled(bundle)
const { problems, byHand } = checkCoverage({ entries: bundle.entries, auto, ...(await readCoverage()) })
console.log(`CritCrafter rules coverage: ${bundle.entries.length} entries, ${auto.size} modelled automatically, ${byHand.size} classified by hand`)
if (problems.length) {
  console.error(`\n${problems.length} problem(s):\n${problems.slice(0, 50).join('\n')}${problems.length > 50 ? '\n…' : ''}`)
  process.exit(1)
}
