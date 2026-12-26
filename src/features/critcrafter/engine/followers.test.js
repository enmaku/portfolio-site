// Followers, swarms and hordes through the engine interface, on the committed Captain, Swarmkeeper and Necrologist exports.
// Literal numbers are worked by hand from Battlecry! pg. 66-83 and Howl of the Wild pg. 72-73.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import Ajv2020 from 'ajv/dist/2020.js'
import addFormats from 'ajv-formats'
import { open, choose, value, stat } from './testing.js'

const read = (path) => JSON.parse(readFileSync(new URL(`../../../../${path}`, import.meta.url), 'utf8'))
const schema = read('public/critcrafter/schema/character/v1.json')
const ajv = new Ajv2020({ strict: true, allowUnionTypes: true, strictRequired: false, strictTypes: false, allErrors: true })
addFormats(ajv)
const validate = ajv.compile(schema)

const outside = (name) => ({ name, unsupported: { kind: 'feat' } })
/** An export's class and archetype feats as they import: Unsupported entries in the class feat slots of their levels. */
async function fromExport(file, { level, extra = [] } = {}) {
  const { build } = read(`docs/critcrafter/fixtures/pathbuilder-exports/${file}.json`)
  const s = await open()
  s.apply({ type: 'setLevel', level: level ?? build.level })
  choose(s, { class: build.class })
  const feats = build.feats.filter((f) => f[2] === 'Archetype Feat' || f[2] === 'Class Feat').map((f) => [f[0], f[3]])
  for (const [name, at] of [...feats, ...extra]) s.apply({ type: 'choose', slot: `class-${at}`, value: outside(name) })
  return s
}
const pet = (s, key) => s.view.pets.find((p) => p.key === key)
const row = (s, key, choice) => pet(s, key).choices.find((c) => c.key === choice)
const set = (s, key, choice, v) => s.apply({ type: 'pet', pet: key, choice, value: v })
const at = (s, key, id) => value(s, `pet:${key}:${id}`)
const summary = (s, key) => ['hp', 'ac', 'save:fortitude', 'save:reflex', 'save:will', 'perception'].map((x) => at(s, key, x))
const strikes = (s, key) => pet(s, key).attacks.map((a) => [a.name, value(s, a.attack), a.text])
const saved = (s) => {
  const document = s.write({ id: '00000000-0000-4000-8000-000000000000', name: 'x', now: '2026-12-26T00:00:00Z' })
  assert.ok(validate(document), JSON.stringify(validate.errors))
  return document.choices.pets
}

test('the Captain export gives two followers, each with nothing but a type to choose', async () => {
  const s = await fromExport('captain-followers')
  assert.deepEqual(s.view.pets.map((p) => [p.key, p.kind, p.label, p.sub]), [['follower', 'follower', 'Follower', 'Veteran'], ['follower-2', 'follower', 'Follower', 'Veteran']])
  assert.equal(pet(s, 'follower').stats, null)
  assert.equal(row(s, 'follower', 'type').status, 'todo')
})

test('a veteran shieldbearer and medic have the book numbers', async () => {
  const s = await fromExport('captain-followers')
  set(s, 'follower', 'type', 'followerType:shieldbearer')
  set(s, 'follower-2', 'type', 'followerType:medic')
  assert.deepEqual(summary(s, 'follower'), [8 + 10 * 10, 29, 18, 13, 16, 16])
  assert.deepEqual(strikes(s, 'follower'), [['Longsword', 19, '2d8+6 slashing'], ['Shield boss', 19, '2d6+6 bludgeoning']])
  assert.deepEqual(['speed', 'skill:athletics', 'skill:crafting', 'skill:lore:Warfare', 'skill:stealth'].map((x) => at(s, 'follower', x)), [20, 18, 15, 15, 1])
  assert.deepEqual(summary(s, 'follower-2'), [6 + 8 * 10, 28, 16, 16, 18, 18])
  assert.deepEqual(strikes(s, 'follower-2'), [['Scalpel', 19, '2d4+3 piercing plus 1 persistent bleed (1d6 on a critical hit)']])
  assert.deepEqual(['speed', 'skill:medicine', 'skill:lore:Herbalism'].map((x) => at(s, 'follower-2', x)), [25, 21, 15])
  assert.ok(pet(s, 'follower').abilities.some(([n]) => n === 'Shield'))
  assert.ok(stat(s, 'pet:follower:ac').situational.some((x) => x.label.includes('Raise a Shield')))
  assert.deepEqual(saved(s).map((p) => [p.key, p.follower.type.id]), [['follower', 'followerType:shieldbearer'], ['follower-2', 'followerType:medic']])
  assert.deepEqual(s.view.unresolved.filter((x) => x.id?.startsWith('follower')), [])
})

test('a follower advances only with its feats, and Leader of All gives it an ancestry', async () => {
  const s = await fromExport('captain-followers', { level: 4 })
  set(s, 'follower', 'type', 'followerType:berserker')
  assert.equal(pet(s, 'follower').sub, 'Novice berserker')
  assert.deepEqual(summary(s, 'follower'), [8 + 8 * 4, 10 + 0 + 6 + 3, 8, 6, 6, 6])
  assert.deepEqual(strikes(s, 'follower'), [['Falchion', 9, '1d10+3 slashing']])
  assert.equal(row(s, 'follower', 'ancestry'), undefined)
  s.apply({ type: 'choose', slot: 'class-10', value: outside('Leader of All') })
  s.apply({ type: 'setLevel', level: 10 })
  set(s, 'follower', 'ancestry', 'ancestry:elf')
  assert.equal(at(s, 'follower', 'speed'), 30)
  assert.equal(pet(s, 'follower').sub, 'Veteran berserker Elf')
  assert.deepEqual(pet(s, 'follower').senses, ['low-light vision'])
})

test('an adept asks for its lores, skill and damage types', async () => {
  const s = await fromExport('captain-followers', { extra: [['Exceptional Follower', 14]], level: 14 })
  set(s, 'follower', 'type', 'followerType:adept')
  set(s, 'follower', 'lore:1', 'Library')
  set(s, 'follower', 'skill', 'followerSkill:occultism')
  set(s, 'follower', 'damage', ['damageType:fire', 'damageType:cold'])
  set(s, 'follower', 'damage:veteran', 'damageType:force')
  assert.equal(at(s, 'follower', 'skill:lore:Library'), 6 + 14 + 5)
  assert.deepEqual([at(s, 'follower', 'skill:occultism'), at(s, 'follower', 'skill:nature')], [4 + 14 + 5, 2 + 14 + 4])
  assert.deepEqual(strikes(s, 'follower'), [
    ['Dagger', 4 + 14 + 3 + 2, '3d4+1 piercing + 5 fire or cold or force'],
    ['Energy blast', 4 + 14 + 5 + 2, '3d6+4 fire or cold or force'],
    ['Energy Wave', 10 + 14 + 4 + 5, '3d6+4 fire or cold or force'],
  ])
  assert.equal(pet(s, 'follower').credit, 'Pathfinder #223: Hell’s Destiny (ORC)')
  assert.equal(saved(s)[0].follower.lores['lore:1'], 'Library')
})

test('the Swarmkeeper swarm uses its character’s defenses and hits by save', async () => {
  const s = await fromExport('swarmkeeper-swarm')
  const swarm = pet(s, 'swarm')
  assert.deepEqual([swarm.label, swarm.size, swarm.sharedHp, swarm.grantedBy], ['Swarm', 'Large', true, 'class-2'])
  for (const id of ['ac', 'save:fortitude', 'save:reflex', 'save:will']) assert.equal(at(s, 'swarm', id), value(s, id))
  assert.equal(stat(s, 'pet:swarm:hp'), undefined)
  assert.equal(at(s, 'swarm', 'class-dc'), stat(s, 'class-dc').value)
  assert.deepEqual(swarm.attacks.map((a) => [a.name, a.dc, a.text]), [['Bite and Sting', true, '4d4 piercing'], ['Pyre Ant Sting', true, '2d6 persistent poison']])
  assert.deepEqual(swarm.speeds.map((x) => [x.type, value(s, x.stat)]), [['land', 20], ['climb', 20], ['swim', 20]])
  set(s, 'swarm', 'form', 'Beetles')
  assert.equal(saved(s)[0].swarm.form, 'Beetles')
})

test('the Necrologist horde marches at 30 feet and takes its damage type from what it is raised as', async () => {
  const s = await fromExport('necrologist-horde')
  const horde = () => pet(s, 'horde')
  assert.deepEqual([horde().label, horde().size], ['Undead horde', 'Huge'])
  assert.equal(at(s, 'horde', 'speed'), 30)
  assert.equal(at(s, 'horde', 'class-dc'), stat(s, 'spell-dc:class:wizard').value)
  assert.equal(horde().attacks[0].text, '4d6 slashing (skeletons) or bludgeoning (zombies)')
  assert.match(row(s, 'horde', 'form').options.find((o) => o.name === 'Spirits').why, /Ghostsong/)
  set(s, 'horde', 'form', 'hordeForm:zombies')
  assert.equal(horde().attacks[0].text, '4d6 bludgeoning')
  assert.equal(saved(s)[0].horde.creature.id, 'hordeForm:zombies')
})

test('damage to a swarm is the character’s, after its weakness and resistance; it can’t be prone', async () => {
  const s = await fromExport('swarmkeeper-swarm')
  const hurt = (kinds, amount = 10) => {
    s.apply({ type: 'hp', mode: 'set', amount: 999 })
    s.apply({ type: 'hp', mode: 'damage', amount, via: 'swarm', kinds })
    return s.view.hp().max - s.view.hp().current
  }
  assert.deepEqual([hurt([]), hurt(['physical']), hurt(['area']), hurt(['physical', 'area']), hurt(['physical'], 3)], [10, 2, 18, 10, 0])
  s.apply({ type: 'conditions', who: 'swarm', list: [{ id: 'prone' }, { id: 'frightened', value: 1 }], label: 'x' })
  assert.deepEqual(s.view.conditions('swarm').map((c) => c.id), ['frightened'])
  assert.equal(at(s, 'swarm', 'ac'), value(s, 'ac') - 1)
  const before = s.view.hp().current
  s.apply({ type: 'conditions', who: 'swarm', list: [{ id: 'drained', value: 1 }], label: 'x' })
  assert.equal(s.view.hp().current, before)
})

test('a horde takes one of a captain’s follower places', async () => {
  const s = await fromExport('captain-followers', { level: 12, extra: [['Necrologist Dedication', 10]] })
  assert.deepEqual(s.view.pets.map((p) => p.key), ['follower', 'horde'])
})
