import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import Ajv from 'ajv/dist/2020.js'
import { openSession } from '../index.js'
import { applyPetAnswers } from './petAnswers.js'
import { loadBundleFromDisk } from '../../editor/rules/bundleFromDisk.js'

const bundle = await loadBundleFromDisk()
const json = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url)))
const load = (name) => json(`../../../../../docs/critcrafter/fixtures/pathbuilder-exports/${name}.json`)
const ajv = new Ajv({ strict: false })
const valid = ajv.compile(json('../../../../../public/critcrafter/schema/character/v1.json'))

/** The session for an export, its document checked against the format. */
function read(name, change = (x) => x) {
  const s = openSession({ bundle, pathbuilder: change(load(name)), now: '2026-12-26T00:00:00.000Z' })
  const doc = s.write({ id: '3f2b8c1a-0000-4000-8000-000000000000', name, now: '2026-12-26T00:00:00.000Z' })
  assert.ok(valid(doc), `${name}: ${ajv.errorsText(valid.errors)}`)
  return s
}
const kinds = (s) => s.view.pets.map((p) => p.kind)
const choice = (s, pet, key) => s.view.pets.find((p) => p.key === pet).choices.find((c) => c.key === key)
const todo = (s, pet) => s.view.pets.find((p) => p.key === pet).choices.filter((c) => c.status === 'todo').map((c) => c.key)
const said = (s, pet, ...keys) => keys.map((k) => choice(s, pet, k)?.value)

test('animal companions keep their animals, incredible types, specializations and barding', () => {
  const s = read('animal-companions-incredible')
  assert.deepEqual(s.view.pets.map((p) => p.name), ['', '', '', ''])
  assert.deepEqual(said(s, 'companion', 'animal', 'incredible', 'barding'), ['Horse', 'Nimble', 'Light Barding'])
  assert.deepEqual(said(s, 'companion-2', 'animal', 'incredible', 'spec:0', 'spec:1'), ['Beetle', 'Savage', 'Racer (Swimming)', 'Ambusher'])
  assert.deepEqual(said(s, 'companion-3', 'incredible', 'barding'), ['Indomitable', 'Unarmored'])
  assert.deepEqual(s.view.character.pets.map((p) => p.animalCompanion.incredible.name), ['Nimble', 'Savage', 'Indomitable', 'Genie-Touched (Djinni)'])
  assert.ok(s.view.pets.every((p) => p.imported && p.stats))
  // The first has no specializations in the export, though the feats give two.
  assert.deepEqual(todo(s, 'companion'), ['spec:0', 'spec:1'])
})

test('a companion that is not incredible takes no type, and gear the rules lack is kept by name', () => {
  const mature = read('animal-companions-mature')
  assert.deepEqual(mature.view.character.pets.map((p) => p.animalCompanion.incredible), [undefined, undefined, undefined, undefined])
  assert.deepEqual(mature.view.pets.map((p) => p.name), ['Dusty', '', '', ''])
  const s = read('many-pets-oracle')
  assert.deepEqual(kinds(s), ['animalCompanion', 'animalCompanion', 'animalCompanion', 'familiar'])
  assert.deepEqual(said(s, 'companion-3', 'animal'), ['Riding Tarantula'])
  assert.deepEqual(s.view.character.pets[0].equipment[0].item, { name: 'Hosteling Statuette', unsupported: { kind: 'item' } })
  assert.equal(s.importReport.petKept.filter((k) => k.name === 'Hosteling Statuette').length, 3)
  assert.deepEqual(s.view.unresolved, [])
})

test('the kind Pathbuilder glues to a pet\u2019s name is taken off', () => {
  const names = (name, change) => read(name, change).view.pets.map((p) => p.name)
  assert.deepEqual(names('many-pets-oracle'), ['Giant Widow (Nyame)', 'Orb Weaver (Asase)', 'Obaara', 'Spider Mask (Adaze)'])
  assert.equal(names('taraan-skyseeker')[0], 'Erudite (Eru)')
  // A hyphen of the player's own stays: only the age and the pet's own animal are Pathbuilder's.
  const renamed = (to) => (x) => { x.build.pets[0].name = to; return x }
  assert.equal(names('animal-companions-mature', renamed('Jean - Luc - Mature Horse'))[0], 'Jean - Luc')
  assert.equal(names('animal-companions-mature', renamed('Dusty - Old Faithful'))[0], 'Dusty - Old Faithful')
})

test('a familiar keeps its abilities, even when what gives it has no rules here', () => {
  const s = read('many-pets-oracle')
  const card = s.view.pets.find((p) => p.key === 'familiar')
  assert.equal(card.label, 'Familiar')
  assert.equal(card.name, 'Spider Mask (Adaze)')
  assert.deepEqual(choice(s, 'familiar', 'abilities').selected, ['Darkvision', 'Share Senses', 'Tattoo Transformation', 'Manual Dexterity'])
  assert.deepEqual(s.view.character.pets.at(-1).familiar.abilities.map((a) => a.ability.name), ['Darkvision', 'Share Senses', 'Tattoo Transformation', 'Manual Dexterity'])
  assert.equal(card.abilities.length, 4)
  const witch = read('witch-familiar-perception')
  assert.deepEqual(choice(witch, 'familiar', 'abilities').selected, ['Tough', 'Flier'])
  assert.equal(witch.view.pets[0].name, '')
  assert.deepEqual(todo(read('witch-familiar-skilled-resistance'), 'familiar'), ['skill:0', 'resist'])
  assert.deepEqual(choice(read('pet-feat-familiar'), 'familiar', 'abilities').selected, ['Tough', 'Climber'])
  const taraan = read('taraan-skyseeker')
  assert.equal(taraan.view.character.pets[0].familiar.specific.name, 'Elemental Wisp (Earth)')
  assert.ok(taraan.importReport.petKept.some((k) => k.name === 'Elemental Wisp (Earth)'))
  assert.equal(taraan.view.character.pets[0].familiar.abilities.length, 6)
})

test('an eidolon has its type, and the rest is not chosen', () => {
  for (const [name, type] of [['anya', 'Beast Eidolon'], ['yggostrus', 'Dragon Eidolon'], ['summoner-eidolon-level5', 'Dragon Eidolon'], ['summoner-dragon-eidolon', 'Dragon Eidolon'], ['summoner-eidolon-format-test', 'Dragon Eidolon']]) {
    const s = read(name)
    assert.deepEqual(said(s, 'eidolon', 'type'), [type], name)
    assert.ok(todo(s, 'eidolon').includes('preset'), name)
  }
  // Its dedication breaks the rules here, so the type waits under Enter again with it.
  const dedicated = read('summoner-dedication-eidolon')
  assert.equal(dedicated.importReport.left.find((l) => l.name === 'Beast Eidolon').slot, 'class-2')
})

test('construct companions take the inventor modifications, and other routes keep a card', () => {
  const s = read('inventor-construct-modifications')
  assert.deepEqual(said(s, 'construct', 'mod:initial', 'mod:breakthrough', 'mod:revolutionary'), ['Wonder Gears', 'Durable Construction', 'Resistant Coating'])
  assert.deepEqual(said(read('inventor-advanced-construct'), 'construct', 'mod:initial'), ['Projectile Launcher'])
  for (const name of ['cy-an-copperbottom', 'inventor-construct-test']) assert.deepEqual(todo(read(name), 'construct'), ['mod:initial'], name)
  for (const [name, by] of [['clockwork-reanimator-construct', 'Clockwork Reanimator Dedication'], ['lightning-surgeon-construct', 'Rise, My Creature!']]) {
    const outside = read(name)
    assert.deepEqual(outside.view.pets.map((p) => [p.kind, p.note, p.stats]), [['construct', 'Numbers not available', null]], name)
    assert.equal(outside.view.character.pets[0].unsupported.grantedByName, by)
  }
})

test('followers, swarms and hordes come with their feats, their choices not chosen', () => {
  const followers = read('captain-followers')
  assert.deepEqual(kinds(followers), ['follower', 'follower'])
  assert.deepEqual(todo(followers, 'follower'), ['type'])
  assert.deepEqual(kinds(read('swarmkeeper-swarm')), ['swarm'])
  assert.deepEqual(kinds(read('necrologist-horde')), ['horde'])
})

/** The answers the viewer committed beside an export, applied to its import. */
function answered(name, answers = load(`${name}.answers`)) {
  const s = read(name)
  return { s, copied: applyPetAnswers(s, load(name).build, answers) }
}

test('viewer answers for the same pets become their choices', () => {
  const eidolon = answered('summoner-eidolon-level5')
  assert.deepEqual(eidolon.copied, ['Eidolon'])
  assert.deepEqual(said(eidolon.s, 'eidolon', 'preset', 'boosts:5'), ['Brazen', 'Str, Dex, Con, Wis'])
  const familiar = answered('witch-familiar-skilled-resistance')
  assert.deepEqual(familiar.copied, ['Familiar'])
  assert.deepEqual(said(familiar.s, 'familiar', 'skill:0'), ['Arcana'])
})

test('answers for another pet, or that no longer fit, are left', () => {
  const stale = { 'pets:eidolon#1': { id: 'eidolon:beast eidolon', eidolon: { preset: 'Brazen' } } }
  assert.deepEqual(answered('summoner-eidolon-level5', stale).copied, [])
  const wrong = { 'pets:eidolon#1': { id: 'eidolon:dragon eidolon', eidolon: { preset: 'Nothing', boosts: { 5: ['luck'] } } } }
  const { s, copied } = answered('summoner-eidolon-level5', wrong)
  assert.deepEqual(copied, [])
  assert.ok(todo(s, 'eidolon').includes('preset'))
})
