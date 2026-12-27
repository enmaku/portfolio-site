import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { openSession } from '../index.js'
import { loadBundleFromDisk } from '../../editor/rules/bundleFromDisk.js'

const bundle = await loadBundleFromDisk()
const load = (name) => JSON.parse(readFileSync(new URL(`../../../../../docs/critcrafter/fixtures/${name}.json`, import.meta.url)))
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

test('an unsupported ancestry and background leave the Level 1 boosts to the class and free boosts', () => {
  const s = read(load('pathbuilder-exports/many-pets-oracle'))
  assert.equal(s.view.slot('ancestry').status, 'unsupported')
  assert.equal(s.view.slot('background').status, 'unsupported')
  const choice = s.view.choice('boosts-1')
  const ancestry = choice.groups.find((g) => g.key === 'ancestry')
  const background = choice.groups.find((g) => g.key === 'background')
  assert.equal(ancestry.label, 'Ancestry: Anadi')
  assert.match(ancestry.missing, /Unsupported ancestry/)
  assert.equal(background.label, 'Background: Academic (Nature)')
  assert.match(background.missing, /Unsupported background/)
  assert.equal(choice.groups.find((g) => g.key === 'free').taken.length, 4)
  assert.equal(choice.filled, true)
  assert.equal(s.view.slot('boosts-1').status, 'ok')
  const languages = s.view.choice('languages:start')
  assert.equal(languages.filled, true)
  assert.match(languages.notes[0], /Unsupported ancestry/)
  assert.equal(s.view.slot('languages:start').status, 'ok')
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

test('a supported ancestry and background still have boosts to choose', () => {
  const s = read(load('pathbuilder-exports/dwarf-fighter-toughness'))
  const groups = s.view.choice('boosts-1').groups
  assert.deepEqual([groups.find((g) => g.key === 'ancestry').label, groups.find((g) => g.key === 'ancestry').missing], ['Ancestry: Dwarf', null])
  assert.deepEqual([groups.find((g) => g.key === 'background').label, groups.find((g) => g.key === 'background').missing], ['Background: Barkeep', null])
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
