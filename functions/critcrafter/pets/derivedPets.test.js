'use strict'
// Detection, ordering and the no-number cards: followers, swarm, horde (pet-goldens.md sections 5, 6, 7).
const test = require('node:test')
const assert = require('node:assert/strict')
const { loadBuild, syntheticBuild, EXPORT_NAMES } = require('../test/builds')
const { sheetFor, petWarnings } = require('./testUtil')
const { registeredKinds } = require('./registry')

const feat = (name, type = 'Archetype Feat', level = 1) => [name, null, type, level]
const summary = (sheet) => sheet.pets.map((p) => [p.kind, p.title, p.subtitle, p.key])
const NO_NUMBER_FIELDS = (p) => [p.hp, p.ac, p.perception, p.saves.fortitude, p.saves.reflex, p.saves.will]

// 5 captain-followers (rules)
test('captain-followers: Follower and Follower 2, no numbers, the same follower-feat text on each (5)', async () => {
  const sheet = await sheetFor(loadBuild('captain-followers'))
  assert.deepEqual(summary(sheet), [
    ['follower', 'Follower', null, 'pets:follower#1'],
    ['follower', 'Follower 2', null, 'pets:follower-2#1'],
  ])
  for (const p of sheet.pets) {
    assert.deepEqual(NO_NUMBER_FIELDS(p), [null, null, null, null, null, null])
    assert.deepEqual(p.skills.concat(p.attacks, p.speeds, p.presets), [])
    assert.deepEqual(p.abilities.map((a) => a.name), ['Additional Follower', 'Experienced Follower', 'Veteran Follower', 'Direct Follower'])
    assert.match(p.note, /No numbers in v1/)
  }
  assert.deepEqual(petWarnings(sheet), [])
})

// 5 swarmkeeper-swarm and necrologist-horde (rules)
test('swarmkeeper-swarm: one swarm card with resistance and weakness 8 and the archetype abilities as text (5)', async () => {
  const sheet = await sheetFor(loadBuild('swarmkeeper-swarm'))
  assert.deepEqual(summary(sheet), [['swarm', 'Swarm', null, 'pets:swarm#1']])
  const [swarm] = sheet.pets
  assert.deepEqual(NO_NUMBER_FIELDS(swarm), [null, null, null, null, null, null])
  assert.match(swarm.note, /Resistance to physical damage 8, weakness to area and splash damage 8/)
  assert.match(swarm.note, /uses your defenses/)
  assert.deepEqual(swarm.abilities.map((a) => a.name), ['Swarmkeeper Dedication', 'Swarm Forth', 'Bite and Sting', 'Mobile Swarm', 'Pyre Ant Sting'])
  assert.deepEqual(petWarnings(sheet), [])
})

test('necrologist-horde: one horde card with resistance and weakness 12 and the archetype abilities as text (5)', async () => {
  const sheet = await sheetFor(loadBuild('necrologist-horde'))
  assert.deepEqual(summary(sheet), [['horde', 'Undead horde', null, 'pets:undead-horde#1']])
  const [horde] = sheet.pets
  assert.deepEqual(NO_NUMBER_FIELDS(horde), [null, null, null, null, null, null])
  assert.match(horde.note, /Resistance 12 to physical damage, weakness 12 to area and splash damage/)
  assert.match(horde.note, /Huge, mindless and undead with Speed 20/)
  assert.deepEqual(horde.abilities.map((a) => a.name), ['Necrologist Dedication', 'Shambling March', 'Preserve the Horde', 'Raise the Horde', 'Mobbing Assault'])
})

// 5 synthetic Captain plus Necrologist
test('follower count: 1 + Additional Followers, at most 4, one slot taken by a Necrologist horde, never below 1 (5)', async () => {
  const cases = [
    [0, false, 1, 0], [1, false, 2, 0], [3, false, 4, 0], [0, true, 1, 1], [1, true, 1, 1], [3, true, 3, 1], [5, false, 4, 0],
  ]
  for (const [additional, necrologist, followers, hordes] of cases) {
    const feats = [feat('Captain Dedication'), ...Array.from({ length: additional }, () => feat('Additional Follower'))]
    if (necrologist) feats.push(feat('Necrologist Dedication'))
    const sheet = await sheetFor(syntheticBuild({ level: 12, feats }))
    const kinds = sheet.pets.map((p) => p.kind)
    assert.equal(kinds.filter((k) => k === 'follower').length, followers, `${additional} additional, necrologist ${necrologist}`)
    assert.equal(kinds.filter((k) => k === 'horde').length, hordes)
  }
})

test('display order: followers, swarm, horde, then familiars; row keys never collide across pets (section 6)', async () => {
  const sheet = await sheetFor(
    syntheticBuild({
      level: 12,
      feats: [feat('Captain Dedication'), feat('Swarmkeeper Dedication'), feat('Necrologist Dedication')],
      familiars: [{ type: 'Familiar', name: 'Zip', specific: null, equipment: [], abilities: ['Tough'] }],
      specials: ['Familiar'],
    }),
  )
  assert.deepEqual(sheet.pets.map((p) => p.kind), ['follower', 'swarm', 'horde', 'familiar'])
  assert.deepEqual(sheet.pets.map((p) => p.key), ['pets:follower#1', 'pets:swarm#1', 'pets:undead-horde#1', 'pets:zip#1'])
})

test('two pets with the same title get #1 and #2 keys', async () => {
  const sheet = await sheetFor(
    syntheticBuild({ familiars: [{ type: 'Familiar', name: 'Zip', abilities: [] }, { type: 'Familiar', name: 'Zip', abilities: [] }], specials: ['Familiar'] }),
  )
  assert.deepEqual(sheet.pets.map((p) => p.key), ['pets:zip#1', 'pets:zip#2'])
})

// warnings
test('pet_unparsed: a pets[] entry that is not an object is skipped with a warning (7)', async () => {
  const sheet = await sheetFor(syntheticBuild({ pets: [null, 'x'] }))
  assert.deepEqual(petWarnings(sheet).map((w) => [w.code, w.path]), [['pet_unparsed', 'pets[0]'], ['pet_unparsed', 'pets[1]']])
})

test('pet_type_unexpected: a pets[] entry whose type is not Animal Companion warns, the array still fixes the kind (7)', async () => {
  const sheet = await sheetFor(syntheticBuild({ pets: [{ type: 'Familiar', name: 'Odd', animal: 'Wolf' }] }))
  assert.deepEqual(petWarnings(sheet).map((w) => [w.code, w.path]), [['pet_type_unexpected', 'pets[0]']])
})

// 6 inventory: clean exports
test('no pet warning fires on any committed export, and exports without pets give pets: [] (6, 7)', async () => {
  const none = ['dwarf-fighter-barbarian-resiliency', 'dwarf-fighter-toughness', 'lithrei-woeborn', 'solanum-calabash']
  for (const name of EXPORT_NAMES) {
    const sheet = await sheetFor(loadBuild(name))
    assert.deepEqual(petWarnings(sheet), [], name)
    if (none.includes(name)) assert.deepEqual(sheet.pets, [], name)
  }
})

test('the registry holds the builders delivered so far; other kinds simply give no card yet', () => {
  for (const kind of ['familiar', 'follower', 'swarm', 'horde']) assert.ok(registeredKinds().includes(kind), kind)
})

test('detection finds the derived pets of the other tickets: no card yet, but also no warning and no crash (5, 6)', async () => {
  const sheet = await sheetFor(loadBuild('summoner-dragon-eidolon'))
  assert.equal(sheet.pets.filter((p) => p.kind === 'eidolon').length, registeredKinds().includes('eidolon') ? 1 : 0)
  assert.deepEqual(petWarnings(sheet), [])
})
