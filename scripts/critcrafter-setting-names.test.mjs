// The owner's review of entries that name Paizo's setting (Reserved Material or Product Identity), docs/critcrafter/setting-names-review.md.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { findSettingNames, reviewPage, unreviewed } from './critcrafter-setting-names-lib.mjs'
import { readEntries, readHandAuthored } from './critcrafter-bundle-io.mjs'

const entry = (id, name, description = '', system = {}) => ({ id, category: 'feat', name, description, system, title: 'Pathfinder Player Core', license: 'ORC' })
const NAMES = ['Nex', 'Torag', 'First World']

test('finds setting names in the name, the rules text and the data, as whole words only', () => {
  const found = findSettingNames(
    [
      entry('feat:a', 'First World Magic', '<p>Magic of the <em>First World</em>.</p>'),
      entry('feat:b', 'Shot', '', { prerequisites: { value: [{ value: 'worshipper of Torag' }] } }),
      entry('feat:c', 'Next Shot', '<p>The Nexus.</p>'),
      entry('feat:d', 'Forge', '<p>Torag’s hammer</p>'),
    ],
    NAMES,
  )
  assert.deepEqual(found.map((f) => [f.id, f.names, f.where]), [
    ['feat:a', ['First World'], ['name', 'text']],
    ['feat:b', ['Torag'], ['data']],
    ['feat:d', ['Torag'], ['text']],
  ])
})

test('an entry without a recommendation is reported, and so is a recommendation for an entry that has gone', () => {
  const found = findSettingNames([entry('feat:a', 'Torag')], NAMES)
  assert.deepEqual(unreviewed(found, { 'feat:a': {} }), { missing: [], gone: [] })
  assert.deepEqual(unreviewed(found, { 'feat:z': {} }), { missing: ['feat:a'], gone: ['feat:z'] })
})

test('the review page lists each entry with its recommendation and reason', () => {
  const found = findSettingNames([entry('feat:a', 'Forge', '<p>Torag made it.</p>')], NAMES)
  const page = reviewPage(found, { 'feat:a': { recommend: 'reword', why: 'Story only.' } })
  assert.match(page, /\| `feat:a` \| Forge \| Torag \| text \| Story only\. \|/)
})

const at = (rel) => fileURLToPath(new URL(rel, import.meta.url))
test('every committed recommendation is one of the three, with a reason', () => {
  const { settingNames } = readHandAuthored(at('./critcrafter-hand-authored'))
  for (const [id, { recommend, why }] of Object.entries(settingNames.review)) {
    assert.ok(['keep', 'reword', 'drop'].includes(recommend) && why, id)
    assert.ok(readFileSync(at('../docs/critcrafter/setting-names-review.md'), 'utf8').includes(`\`${id}\``), `${id} is not in the page`)
  }
})

const PUBLISHED = at('../public/critcrafter/rules')
test('every published entry with a setting name has a recommendation', { skip: !existsSync(`${PUBLISHED}/manifest.json`) }, () => {
  const { settingNames } = readHandAuthored(at('./critcrafter-hand-authored'))
  const entries = readEntries(PUBLISHED).filter((row) => row.category !== 'alias')
  assert.deepEqual(unreviewed(findSettingNames(entries, settingNames.names), settingNames.review).missing, [])
})
