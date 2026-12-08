'use strict'
// Eidolon and construct cards through the whole sheet assembly (registry plug-in), pet-goldens.md section 6 and 7.
const test = require('node:test')
const assert = require('node:assert/strict')
const { loadBuild, syntheticBuild } = require('../test/builds')
const { sheetFor, petWarnings } = require('./testUtil')

const summary = (sheet) => sheet.pets.map((p) => [p.kind, p.title, p.subtitle, p.key])

test('section 6: eidolon cards through the sheet, with title, subtitle and key', async () => {
  const expected = {
    'summoner-eidolon-format-test': 'Dragon',
    'summoner-dragon-eidolon': 'Dragon',
    'summoner-eidolon-level5': 'Dragon',
    yggostrus: 'Dragon (legacy)',
    anya: 'Beast (legacy)',
    'summoner-dedication-eidolon': 'Beast',
  }
  for (const [name, subtitle] of Object.entries(expected)) {
    const sheet = await sheetFor(loadBuild(name))
    assert.deepEqual(summary(sheet), [['eidolon', 'Eidolon', subtitle, 'pets:eidolon#1']], name)
    assert.deepEqual(petWarnings(sheet), [], name)
    assert.equal(sheet.pets[0].presets.length, 2)
  }
})

test('section 6: construct cards through the sheet', async () => {
  const expected = {
    'inventor-construct-test': 'Inventor',
    'cy-an-copperbottom': 'Inventor',
    'inventor-advanced-construct': 'Inventor',
    'inventor-construct-modifications': 'Inventor',
    'clockwork-reanimator-construct': 'Clockwork Reanimator',
    'lightning-surgeon-construct': 'Lightning Surgeon',
  }
  for (const [name, subtitle] of Object.entries(expected)) {
    const sheet = await sheetFor(loadBuild(name))
    assert.deepEqual(summary(sheet), [['construct', 'Construct companion', subtitle, 'pets:construct-companion#1']], name)
    assert.deepEqual(petWarnings(sheet), [], name)
    assert.equal(sheet.pets[0].repairOnly, true)
  }
})

test('capture #526 numbers survive the assembly: level 5 eidolon AC 21 and advanced construct HP 55', async () => {
  const eid = (await sheetFor(loadBuild('summoner-eidolon-level5'))).pets[0]
  assert.equal(eid.presets[0].ac.value, 21)
  const con = (await sheetFor(loadBuild('inventor-advanced-construct'))).pets[0]
  assert.equal(con.hp.value, 55)
})

test('Elemental and Swarm: a no-number card and one warning; Frobnicator: no card and one warning', async () => {
  const sheet = await sheetFor(syntheticBuild({ class: 'Summoner', specials: ['Elemental Eidolon'] }))
  assert.equal(sheet.pets.length, 1)
  assert.equal(sheet.pets[0].perception, null)
  assert.deepEqual(petWarnings(sheet).map((w) => w.code), ['eidolon_type_unsupported'])
  const bad = await sheetFor(syntheticBuild({ class: 'Summoner', specials: ['Frobnicator Eidolon'] }))
  assert.deepEqual(bad.pets, [])
  assert.deepEqual(petWarnings(bad).map((w) => w.code), ['eidolon_unrecognized'])
})

test('construct_mod_unknown through the sheet', async () => {
  const b = loadBuild('inventor-advanced-construct')
  const sheet = await sheetFor({ ...b, inventorMods: [{ ref: 'Initial Modification', selection: 'Frobnicator', level: 1 }] })
  assert.deepEqual(petWarnings(sheet).map((w) => w.code), ['construct_mod_unknown'])
})

test('order: eidolon before construct', async () => {
  const b = loadBuild('inventor-advanced-construct')
  const sheet = await sheetFor({ ...b, specials: [...b.specials, 'Dragon Eidolon'], class: 'Summoner' })
  assert.deepEqual(sheet.pets.map((p) => p.kind), ['eidolon', 'construct'])
})

test('warning paths use the card real position: a construct after an eidolon warns at pets[1]', async () => {
  const b = loadBuild('inventor-advanced-construct')
  const sheet = await sheetFor({
    ...b,
    class: 'Summoner',
    specials: [...b.specials, 'Elemental Eidolon'],
    inventorMods: [{ ref: 'Initial Modification', selection: 'Frobnicator', level: 1 }],
  })
  assert.deepEqual(sheet.pets.map((p) => p.kind), ['eidolon', 'construct'])
  const paths = Object.fromEntries(petWarnings(sheet).map((w) => [w.code, w.path]))
  assert.equal(paths.eidolon_type_unsupported, 'pets[0]')
  assert.equal(paths.construct_mod_unknown, 'pets[1].abilities')
})

test('construct modification abilities are prefetched and resolve to corpus text', async () => {
  const b = loadBuild('inventor-construct-modifications')
  const sheet = await sheetFor(b)
  const construct = sheet.pets.find((p) => p.kind === 'construct')
  for (const name of ['Wonder Gears', 'Durable Construction', 'Resistant Coating']) {
    const mod = construct.abilities.find((a) => a.name === name)
    assert.ok(mod, `${name} ability present`)
    assert.notEqual(mod.rules, null, `${name} has rules text`)
  }
})

test('detection: one eidolon type with and without a variant is one subject', () => {
  const { detectPets } = require('./detect')
  const subjects = detectPets(syntheticBuild({ class: 'Summoner', specials: ['Dragon Eidolon', 'Dragon Eidolon (Arcane)'] }), () => {})
  assert.equal(subjects.filter((s) => s.kind === 'eidolon').length, 1)
})
