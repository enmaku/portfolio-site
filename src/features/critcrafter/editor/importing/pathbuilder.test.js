import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fetchExport, importedAs, readExport, readId } from './pathbuilder.js'
import { openedFile, SHARE_COPY } from '../library/files.js'
import { loadBundleFromDisk } from '../rules/bundleFromDisk.js'

const bundle = await loadBundleFromDisk()
const anya = readFileSync(new URL('../../../../../docs/critcrafter/fixtures/pathbuilder-exports/anya.json', import.meta.url), 'utf8')
const answers = (status, body) => async () => ({ ok: status < 300, status, text: async () => body })

test('an id comes from a number or a link; a Share Copy link is turned away', () => {
  assert.deepEqual(readId(' 204815 '), { id: '204815' })
  assert.deepEqual(readId('https://pathbuilder2e.com/json.php?id=204815'), { id: '204815' })
  assert.equal(readId('https://pathbuilder2e.com/launch.html?build=1234').problem, SHARE_COPY)
  assert.match(readId('Sorrel').problem, /isn't a Pathbuilder id/)
})

test('an export is fetched from Pathbuilder by the browser', async () => {
  let asked
  const got = await fetchExport('7', async (url) => { asked = url; return answers(200, anya)() })
  assert.equal(asked, 'https://pathbuilder2e.com/json.php?id=7')
  assert.equal(got.json.build.name, JSON.parse(anya).build.name)
})

test('a failed fetch and a wrong id each say what happened', async () => {
  assert.match((await fetchExport('7', async () => { throw new TypeError('offline') })).problem, /Couldn't reach Pathbuilder/)
  assert.match((await fetchExport('7', answers(200, '{"success":false}'))).problem, /no character with id 7/)
  assert.match((await fetchExport('7', answers(500, ''))).problem, /didn't answer/)
})

test('a damaged file and a Share Copy each say what happened', () => {
  assert.match(openedFile('{"success":true,"build":{').problem, /damaged/)
  assert.equal(openedFile('{"characterData":{}}').problem, SHARE_COPY)
  const logged = console.error
  console.error = () => {}
  try {
    assert.match(readExport({ success: true, build: { name: 'Half' } }, bundle).problem, /damaged/)
  } finally { console.error = logged }
})

test('an export becomes a document that holds neither the export nor the Pathbuilder id', () => {
  const { name, document } = readExport(JSON.parse(anya), bundle)
  assert.equal(document.meta.name, name)
  assert.equal(document.import.source, 'pathbuilder')
  const text = JSON.stringify(document)
  for (const key of ['pathbuilderId', '"build"', 'specials', 'acTotal']) assert.ok(!text.includes(key), key)
})

test('a re-import is spotted by id, and a file by name', () => {
  const chars = [{ name: 'Anya', pathbuilderId: '7' }, { name: 'Bram', pathbuilderId: null }]
  assert.equal(importedAs(chars, { pathbuilderId: '7', name: 'Renamed' }), chars[0])
  assert.equal(importedAs(chars, { pathbuilderId: '8', name: 'Anya' }), null)
  assert.equal(importedAs(chars, { pathbuilderId: null, name: 'Bram' }), chars[1])
})
