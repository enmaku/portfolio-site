// Runs the real ingest command against a tiny Foundry clone, with the network and Firestore out of reach.
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { after, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { PACK_TYPES } from './critcrafter-ingest-lib.mjs'

const SCRIPT = fileURLToPath(new URL('./critcrafter-ingest.mjs', import.meta.url))
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'critcrafter-ingest-'))
after(() => fs.rmSync(tmp, { recursive: true, force: true }))

const clone = path.join(tmp, 'clone')
const git = (...args) => execFileSync('git', ['-C', clone, '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { encoding: 'utf8' }).trim()

function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, JSON.stringify(data))
}
const item = (name, type, description = 'text') => ({
  _id: name,
  name,
  type,
  system: {
    description: { value: description },
    publication: { license: 'ORC', remaster: true, title: 'Pathfinder Player Core' },
    rules: [],
    traits: { rarity: 'common', value: [] },
  },
})
const packFile = (rel) => path.join(clone, 'packs/pf2e', rel)

for (const pack of Object.keys(PACK_TYPES)) {
  writeJson(packFile(`${pack}/_folders.json`), [])
}
writeJson(packFile('feats/general/toughness.json'), item('Toughness', 'feat'))
writeJson(packFile('spells/fireball.json'), item('Fireball', 'spell'))
git('init', '-q')

function dryRun() {
  git('add', '-A')
  git('commit', '-q', '--allow-empty', '-m', 'x')
  const noFetch = 'data:text/javascript,globalThis.fetch=()=>{throw new Error("network used")}'
  return spawnSync(
    process.execPath,
    ['--import', noFetch, SCRIPT, '--packs', clone, '--sha', git('rev-parse', 'HEAD')],
    // A Firestore call would fail on this port.
    { encoding: 'utf8', timeout: 30000, env: { ...process.env, FIRESTORE_EMULATOR_HOST: '127.0.0.1:1' } },
  )
}
test('a dry run counts the corpus entries without Firestore or the network', () => {
  const run = dryRun()
  assert.equal(run.status, 0, run.stderr)
  assert.match(run.stdout, /Rules corpus: 2 entries, 0 skipped/)
  assert.match(run.stdout, /dry run/i)
})
