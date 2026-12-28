// The committed bundle under public/critcrafter/rules: whole, unmixed, and loadable from disk.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { PUBLISHED_RULES_DIR, loadBundleFromDisk, readPublishedManifest } from './bundleFromDisk.js'

const REGENERATE = 'regenerate it, never merge it by hand (docs/critcrafter/runbook.md, "The committed bundle")'

test('every file the manifest lists is there, with the content it was listed with', () => {
  for (const file of readPublishedManifest().files) {
    const content = readFileSync(path.join(PUBLISHED_RULES_DIR, file.path))
    assert.equal(createHash('sha256').update(content).digest('hex'), file.sha256, `${file.path}: ${REGENERATE}`)
    assert.equal(content.length, file.bytes, file.path)
  }
})

test('no category file is left over from another bundle', () => {
  const listed = new Set(readPublishedManifest().files.map((f) => f.path))
  const onDisk = readdirSync(PUBLISHED_RULES_DIR, { recursive: true }).filter((f) => /\.[0-9a-f]{16}\.json$/.test(f))
  assert.deepEqual(onDisk.filter((f) => !listed.has(f)), [], REGENERATE)
})

test('Node loads the published bundle as plain data', () => {
  const rules = loadBundleFromDisk()
  assert.equal(rules.bundle, readPublishedManifest().bundle)
  const toughness = rules.entries.find((e) => e.id === 'feat:toughness')
  assert.equal(toughness.name, 'Toughness')
  assert.equal(toughness.license, 'ORC')
  assert.ok(rules.entries.some((e) => e.license === 'OGL'))
  assert.ok(rules.entries.every((e) => e.id))
  assert.ok(rules.aliases.length && rules.aliases.every((a) => a.from && Array.isArray(a.to)))
  assert.deepEqual(structuredClone(rules), rules)
})
