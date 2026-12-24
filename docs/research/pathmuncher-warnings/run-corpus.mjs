#!/usr/bin/env node
// Research script for #683: posts every Pathmuncher export through the real critcrafterSheet handler
// against the rules corpus in the Firestore EMULATOR (ingested at the production SHA), and writes every
// warning to warnings.json beside this file. Refuses to run without FIRESTORE_EMULATOR_HOST.
//
//   FIRESTORE_EMULATOR_HOST=127.0.0.1:8188 VITE_FIREBASE_PROJECT_ID=demo-critcrafter \
//     node docs/research/pathmuncher-warnings/run-corpus.mjs [--fresh]
//
// Default: one handler for the whole run, so the resolver's warm-instance cache is shared across exports,
// as on a warm Cloud Functions instance (writes warnings.json). --fresh: a new handler (cold cache) per
// export (writes warnings-fresh.json).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { handlerBuildSheet, emulatorStore } from '../../../scripts/critcrafter-regenerate-fixtures.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const exportsDir = path.resolve(here, '../../critcrafter/fixtures/pathmuncher/exports')
const names = fs.readdirSync(exportsDir, { recursive: true }).map(String).filter((f) => f.endsWith('.json')).sort()
const fresh = process.argv.includes('--fresh')
const store = emulatorStore()
const shared = handlerBuildSheet({ store })
const out = { corpus: null, exports: names.length, warnings: [] }
for (const name of names) {
  const buildSheet = fresh ? handlerBuildSheet({ store }) : shared
  const sheet = await buildSheet(JSON.parse(fs.readFileSync(path.join(exportsDir, name), 'utf8')))
  out.corpus ??= sheet.corpus
  for (const w of sheet.warnings || []) out.warnings.push({ file: name, ...w })
}
const counts = {}
for (const w of out.warnings) counts[w.code] = (counts[w.code] || 0) + 1
out.counts = counts
fs.writeFileSync(path.join(here, fresh ? 'warnings-fresh.json' : 'warnings.json'), `${JSON.stringify(out, null, 1)}\n`)
console.log(JSON.stringify({ fresh, corpus: out.corpus, exports: names.length, counts }))
process.exit(0)
