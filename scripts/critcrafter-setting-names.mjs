#!/usr/bin/env node
/** Writes docs/critcrafter/setting-names-review.md. Usage: npm run critcrafter:setting-names [-- <bundle folder>] */
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { readEntries, readHandAuthored } from './critcrafter-bundle-io.mjs'
import { findSettingNames, reviewPage, unreviewed } from './critcrafter-setting-names-lib.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const bundle = path.resolve(process.argv[2] ?? path.join(ROOT, '.tmp-critcrafter-bundle'))
const entries = readEntries(bundle).filter((row) => row.category !== 'alias')
if (!entries.length) throw new Error(`No rules bundle in ${bundle}. Run npm run critcrafter:ingest first.`)
const { names, review } = readHandAuthored(path.join(ROOT, 'scripts/critcrafter-hand-authored')).settingNames
const found = findSettingNames(entries, names)
const { missing, gone } = unreviewed(found, review)
for (const id of missing) console.error(`No recommendation: ${id}`)
for (const id of gone) console.error(`Recommendation for an entry not found: ${id}`)
if (missing.length || gone.length) process.exit(1)
writeFileSync(path.join(ROOT, 'docs/critcrafter/setting-names-review.md'), reviewPage(found, review))
console.log(`${found.length} entries with setting names`)
