import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import Ajv2020 from 'ajv/dist/2020.js'
import addFormats from 'ajv-formats'
import { openSession } from '../index.js'
import { loadBundleFromDisk } from '../../editor/rules/bundleFromDisk.js'

const bundle = await loadBundleFromDisk()
const read = (path) => JSON.parse(readFileSync(new URL(`../../../../../${path}`, import.meta.url), 'utf8'))
const ajv = new Ajv2020({ strict: true, allowUnionTypes: true, strictRequired: false, strictTypes: false, allErrors: true })
addFormats(ajv)
const validate = ajv.compile(read('public/critcrafter/schema/character/v1.json'))

const NOW = '2026-12-26T00:00:00Z'
const ID = '00000000-0000-4000-8000-000000000000'
const exported = (file) => read(`docs/critcrafter/fixtures/${file}.json`)
const open = (json) => openSession({ bundle, pathbuilder: json, now: NOW })
const kept = (s) => s.view.plan.filter((x) => x.status === 'unsupported')
const names = (s) => kept(s).map((x) => x.text)

/** The document validates and reopens with the same plan. */
function roundTrip(s) {
  const document = s.write({ id: ID, now: NOW })
  assert.ok(validate(document), JSON.stringify(validate.errors))
  const again = openSession({ bundle, document })
  assert.deepEqual(again.view.plan.map((x) => [x.id, x.status, x.text]), s.view.plan.map((x) => [x.id, x.status, x.text]))
  return document
}

test('feats of archetypes outside the boundary are kept by name, and their followers still come', () => {
  const s = open(exported('pathbuilder-exports/captain-followers'))
  assert.deepEqual(names(s), ['Captain Dedication', 'Additional Follower', 'Experienced Follower', 'Veteran Follower'])
  assert.deepEqual(s.view.pets.map((p) => p.kind), ['follower', 'follower'])
  const document = roundTrip(s)
  assert.equal(document.import.source, 'pathbuilder')
})

test("a dual-class character's second class and its feats are Unsupported", () => {
  const s = open(exported('pathbuilder-exports/lithrei-woeborn'))
  const second = kept(s).find((x) => x.text === 'Investigator')
  assert.equal(second.label, 'Second class')
  assert.ok(names(s).includes('Oracle Dedication'))
  roundTrip(s)
})

test('a legacy heritage is Unsupported, not the heritage that replaced it', () => {
  const json = exported('pathbuilder-exports/captain-followers')
  for (const heritage of ['Aasimar', 'Tiefling']) {
    const s = open({ ...json, build: { ...json.build, heritage } })
    assert.equal(s.view.slot('heritage').status, 'unsupported')
    assert.equal(s.view.slot('heritage').text, heritage)
  }
})

test('an unknown ancestry, heritage and background are kept in their slots', () => {
  const s = open(exported('pathmuncher/exports/jack-necromancer9'))
  for (const [id, name] of [['ancestry', 'Skeleton'], ['heritage', 'Sturdy Skeleton'], ['background', "Necromancer's Apprentice"]]) assert.equal(s.view.slot(id).text, name)
  roundTrip(s)
})

test('an Unsupported entry can be deleted, wherever it is kept', () => {
  const s = open(exported('pathbuilder-exports/lithrei-woeborn'))
  const all = kept(s).map((x) => x.id)
  s.apply({ type: 'remove', slots: all })
  assert.deepEqual(kept(s), [])
})

test('an Unsupported entry outlives changes elsewhere', () => {
  const s = open(exported('pathbuilder-exports/lithrei-woeborn'))
  const before = names(s)
  s.apply({ type: 'setLevel', level: s.view.level - 1 })
  assert.deepEqual(names(s), before)
})

test('the languages the export lists fill the language steps', () => {
  const s = open(exported('pathbuilder-exports/anya'))
  const known = s.view.sheet.languages.map((l) => l.name || l.custom)
  for (const language of exported('pathbuilder-exports/anya').build.languages) assert.ok(known.includes(language), language)
})
