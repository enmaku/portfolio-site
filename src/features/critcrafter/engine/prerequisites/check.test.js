// Prerequisites checked on a character, at the slot's own level.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, status, HUMAN_FIGHTER } from '../testing.js'

const option = (s, slot, name) => s.view.choice(slot).options.find((o) => o.name === name)
const character = async (more = {}) => choose(await open(), { ...HUMAN_FIGHTER, 'skills:class': ['medicine', 'stealth', 'society'], ...more })

test('a skill rank is measured at the slot\'s level, and the published text stays', async () => {
  const s = await character()
  const o = option(s, 'skill-2', 'Battle Medicine')
  assert.equal(o.status, 'ok')
  assert.deepEqual(o.checks, [{ ok: true, text: 'trained in Medicine', why: 'Trained in Medicine at level 2' }])
  const later = option(s, 'skill-2', 'Intimidating Glare')
  assert.equal(later.status, 'unmet')
  assert.equal(later.why, 'trained in Intimidation: Untrained in Intimidation at level 2')
})

test('what comes at a later level is too late', async () => {
  const s = await character({ 'skill-increase-3': 'intimidation', 'skill-4': 'Battle Medicine' })
  assert.equal(option(s, 'skill-2', 'Intimidating Glare').why, 'trained in Intimidation: Untrained in Intimidation at level 2; Skill increase (level 3) raises it too late')
  assert.equal(option(s, 'skill-4', 'Intimidating Glare').status, 'ok')
  assert.equal(option(s, 'class-2', 'Medic Dedication').why, 'Battle Medicine: Battle Medicine comes at Skill feat (level 4), after this level 2 choice')
  assert.equal(option(s, 'class-4', 'Medic Dedication').status, 'ok')
})

test('a pick doesn\'t meet its own prerequisite', async () => {
  // Acrobat Dedication makes you an expert in Acrobatics; its prerequisite is to be trained (Player Core 2).
  const s = choose(await open(), { ...HUMAN_FIGHTER, 'class#fighterSkill': 'Athletics', 'class-2': 'Acrobat Dedication' })
  assert.equal(status(s, 'class-2'), 'unmet')
  choose(s, { 'class#fighterSkill': 'Acrobatics' })
  assert.equal(status(s, 'class-2'), 'ok')
})

test('an ineligible feat can be taken: flagged with its reason, until it is accepted or fits', async () => {
  const s = await character({ 'skill-2': 'Intimidating Glare' })
  assert.deepEqual(s.view.slot('skill-2').problems, [{ code: 'prerequisite-unmet:1', ok: false, text: 'trained in Intimidation', why: 'Untrained in Intimidation at level 2' }])
  s.apply({ type: 'acknowledge', slot: 'skill-2' })
  assert.equal(status(s, 'skill-2'), 'acked')
  choose(s, { 'skills:class': ['intimidation', 'stealth', 'society'] })
  assert.equal(status(s, 'skill-2'), 'ok')
})

test('what can\'t be read is never passed over', async () => {
  const s = await character({ 'general-3': 'Diehard', 'general-7': 'Numb to Death' })
  const o = option(s, 'general-7', 'Numb to Death')
  assert.equal(o.status, 'unchecked')
  assert.equal(o.why, 'Prerequisite not checked')
  assert.deepEqual(o.checks.map((c) => [c.ok, c.text]), [[true, 'Diehard'], [null, 'You have died at least once']])
  assert.equal(status(s, 'general-7'), 'unchecked')
  for (const x of s.view.choice('class-20').options) assert.ok(x.status !== 'ok' || x.checks.every((c) => c.ok === true), x.id)
})

test('class features, archetypes and Multifarious Muse meet what they are named in', async () => {
  const s = choose(await open(), { ancestry: 'Human', class: 'Bard', 'granted:class:muses': 'Maestro' })
  assert.equal(option(s, 'class-2', 'Esoteric Polymath').status, 'unmet')
  choose(s, { 'class-2': 'Multifarious Muse', 'class-2#muse': 'Polymath' })
  assert.equal(option(s, 'class-4', 'Esoteric Polymath').status, 'ok')
})

test('attributes, senses and heritage', async () => {
  const s = await character()
  assert.equal(option(s, 'class-2', 'Wizard Dedication').why, 'Intelligence +2: Int +0 at level 2')
  assert.equal(option(s, 'class-2', 'Barbarian Dedication').status, 'ok')
})

test('the hand-written prerequisites: a patron\'s, a bloodline\'s and an eidolon\'s tradition, and kinetic elements', async () => {
  const check = async (answers, slot, name) => option(choose(await open(), { ancestry: 'Human', ...answers }), slot, name).checks.at(-1)
  // Player Core: the Resentment grants occult spells, Silence in Snow primal ones.
  const witch = { class: 'Witch', 'granted:class:patron': 'The Resentment' }
  assert.equal((await check(witch, 'class-2', 'Spirit Familiar (Witch)')).ok, true)
  assert.equal((await check(witch, 'class-2', 'Stitched Familiar')).ok, false)
  // Player Core 2: an imperial sorcerer is arcane, and Arcana is only trained at 12.
  assert.equal((await check({ class: 'Sorcerer', 'granted:class:bloodline': 'classFeature:bloodline-imperial' }, 'class-12', 'Expert Sorcerer Spellcasting')).ok, false)
  const gates = await check({ class: 'Fighter' }, 'class-12', 'Elemental Transformation')
  assert.equal(gates?.ok, false)
})
