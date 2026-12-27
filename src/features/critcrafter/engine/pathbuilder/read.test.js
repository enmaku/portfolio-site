import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { openSession } from '../index.js'
import { loadBundleFromDisk } from '../../editor/rules/bundleFromDisk.js'
import Ajv2020 from 'ajv/dist/2020.js'
import addFormats from 'ajv-formats'
import { open, choose, HUMAN_FIGHTER } from '../testing.js'

const bundle = await loadBundleFromDisk()
const load = (name) => JSON.parse(readFileSync(new URL(`../../../../../docs/critcrafter/fixtures/${name}.json`, import.meta.url)))
const ajv = new Ajv2020({ strict: false, allErrors: true })
addFormats(ajv)
const validate = ajv.compile(JSON.parse(readFileSync(new URL('../../../../../public/critcrafter/schema/character/v1.json', import.meta.url))))
const read = (json) => openSession({ bundle, pathbuilder: json })
const value = (s, id) => s.view.slot(id)?.value

test('picks go to their slots and the level plan is worked back, marked as guessed', () => {
  const s = read(load('pathbuilder-exports/dwarf-fighter-toughness'))
  assert.equal(value(s, 'class').id, 'class:fighter')
  assert.equal(value(s, 'skill-4').id, 'feat:terrifying-resistance')
  // Terrifying Resistance needs expert Intimidation at level 4, so that increase comes first.
  assert.equal(value(s, 'skill-increase-3'), 'intimidation')
  assert.equal(value(s, 'skill-increase-5'), 'athletics')
  const { guessed, short, left } = s.importReport
  assert.ok(guessed.includes('skill-increase-3') && guessed.includes('skills:class'))
  assert.ok(!guessed.includes('skill-4'))
  assert.deepEqual([short, left], [[], []])
  assert.deepEqual(s.view.character.slots['skill-increase-3'].imported, { confidence: 'guessed' })
  assert.equal(s.view.character.slots['skill-4'].imported, true)
})

test('a background that boosts one attribute twice keeps the legal boost and reports the other', () => {
  const s = read(load('pathmuncher/exports/generated/alchemist-04'))
  assert.deepEqual(value(s, 'boosts-1').background, ['str'])
  assert.equal(value(s, 'boosts-1').backgroundFree, undefined)
  assert.ok(s.importReport.left.some((l) => l.slot === 'boosts-1'))
})

test('feats the rules data has but the character cannot take stay in Enter again with their reason', () => {
  const s = read(load('pathbuilder-exports/many-pets-oracle'))
  const phonetic = s.importReport.left.find((l) => l.slot === 'skill-6')
  const linguist = s.importReport.left.find((l) => l.slot === 'archetype-6')
  assert.equal(phonetic?.name, 'Phonetic Training')
  assert.match(phonetic.why, /expert in Society: Trained in Society at level 6/)
  assert.equal(linguist?.name, 'Linguist Dedication')
  assert.match(linguist.why, /Finish Beastmaster Dedication first/)
  // Both are in the rules data, so neither is an Unsupported entry.
  for (const name of ['Phonetic Training', 'Linguist Dedication']) assert.equal(s.importReport.unsupported.some((u) => u.name === name), false)
})

test('empty picks stay empty and nothing above the level is filled or listed', () => {
  const s = read(load('pathbuilder-exports/solanum-calabash'))
  assert.ok(s.importReport.empty.every((id) => s.view.slot(id).level <= s.view.level))
  assert.equal(value(s, 'skill-increase-3'), undefined)
})

test('what is read saves as a document and opens again, with its marks', () => {
  const s = read(load('pathbuilder-exports/dwarf-fighter-toughness'))
  const document = s.write({ id: '00000000-0000-4000-8000-000000000000', now: '2026-12-26T00:00:00Z' })
  const again = openSession({ bundle, document })
  assert.deepEqual(again.view.character.slots, s.view.character.slots)
  assert.deepEqual(s.history, [])
})

test('a level 20 export is read quickly enough not to hold up the page', () => {
  const json = load('pathmuncher/exports/generated/fighter-02')
  read(json)
  const start = process.cpuUsage()
  read(json)
  const { user, system } = process.cpuUsage(start)
  assert.ok((user + system) / 1000 < 3000)
})

/** A level 17 Human Fighter under Automatic Bonus Progression, written as a Pathbuilder export. */
async function abpExport(picks) {
  const s = choose(await open(), HUMAN_FIGHTER)
  s.apply({ type: 'setLevel', level: 17 })
  s.apply({ type: 'setVariant', key: 'abp', on: true })
  choose(s, { 'skill-increase-3': 'athletics', ...picks })
  return s.pathbuilder().file
}

test('under Automatic Bonus Progression the skill potency and apex picks are worked back, marked as guessed (F-settings-10)', async () => {
  const picks = { 'abp-skill-3': 'athletics', 'abp-skill-6': 'stealth', 'abp-skill-9-up': 'athletics', 'abp-apex': 'str' }
  const file = await abpExport(picks)
  const s = read(file)
  const taken = ['abp-skill-3', 'abp-skill-6', 'abp-skill-9-up', 'abp-apex']
  assert.deepEqual(taken.map((id) => value(s, id)), ['athletics', 'stealth', 'athletics', 'str'])
  assert.ok(taken.every((id) => s.importReport.guessed.includes(id)))
  assert.equal(value(s, 'abp-skill-13'), undefined)
  assert.equal(s.view.sheet.attributes.str.modifier, (file.build.abilities.str - 10) / 2)
  assert.deepEqual(s.importReport.left, [])
})

test('what was worked back saves as a document the published schema accepts', async () => {
  const s = read(await abpExport({ 'abp-skill-3': 'athletics', 'abp-apex': 'str' }))
  const document = s.write({ id: '00000000-0000-4000-8000-000000000000', now: '2026-12-26T00:00:00Z' })
  assert.ok(validate(document), JSON.stringify(validate.errors))
})

test('an export with no apex raised leaves the slot empty without a complaint', async () => {
  const s = read(await abpExport({}))
  assert.equal(value(s, 'abp-apex'), undefined)
  assert.equal(value(s, 'abp-skill-3'), undefined)
  assert.deepEqual(s.importReport.left, [])
})

test('attributes and potency that no Automatic Bonus Progression pick explains are reported', async () => {
  const file = await abpExport({})
  file.build.abilities.cha += 4
  file.build.abilities.int += 4
  file.build.mods.Arcana = { 'Potency Bonus': 3 }
  file.build.mods.Occultism = { 'Potency Bonus': 3 }
  file.build.mods.Nature = { 'Potency Bonus': 3 }
  const { left } = read(file).importReport
  assert.ok(left.some((l) => l.slot === 'abp-apex'))
  assert.ok(left.some((l) => /potency/i.test(l.name)))
})
