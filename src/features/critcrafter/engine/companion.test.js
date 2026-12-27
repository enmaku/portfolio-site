// Animal companions through the engine interface. Literal numbers are worked by hand from the Player Core rules (and quoted
// from docs/critcrafter/fixtures/pet-goldens.md); the sweep at the end holds the engine to the sheet function's builder.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, value, stat } from './testing.js'

const ranger = async (level = 1, feats = {}) => {
  const s = await open()
  if (level > 1) s.apply({ type: 'setLevel', level })
  return choose(s, { class: 'Ranger', 'class-1': 'feat:animal-companion-ranger', ...feats })
}
const pet = (s, key = 'companion') => s.view.pets.find((p) => p.key === key)
const set = (s, choice, v, key = 'companion') => s.apply({ type: 'pet', pet: key, choice, value: v })

test('a companion feat gives a pet with its choices, and no numbers until an animal is chosen', async () => {
  const s = await ranger()
  assert.deepEqual(s.view.pets.map((p) => [p.key, p.kind, p.stats]), [['companion', 'animalCompanion', null]])
  assert.deepEqual(pet(s).choices.map((c) => [c.key, c.level, c.status]), [['name', 1, 'ok'], ['animal', 1, 'todo'], ['barding', 1, 'ok']])
})

// #962 (F-pets-03): a companion with no animal chosen says what its numbers wait on, as the follower card does, so the card
// doesn't read as broken; the note goes once an animal is chosen, and a different one says an animal isn't known here.
test('a companion with no animal chosen says what its numbers wait on', async () => {
  const s = await ranger()
  assert.equal(pet(s).note, 'Choose an animal to see its numbers.')
  set(s, 'animal', 'animal:wolf')
  assert.equal(pet(s).note, null)
  set(s, 'animal', null)
  assert.equal(pet(s).note, 'Choose an animal to see its numbers.')
})

test('a young wolf has its Player Core numbers, each with a Breakdown', async () => {
  const s = await ranger()
  set(s, 'animal', 'animal:wolf')
  const k = (x) => `pet:companion:${x}`
  assert.equal(value(s, k('hp')), 14) // 6 + (6 + Con 2) × 1
  assert.equal(value(s, k('ac')), 16) // 10 + Dex 3 + 2 + 1
  assert.deepEqual(['save:fortitude', 'save:reflex', 'save:will', 'perception'].map((x) => value(s, k(x))), [5, 6, 4, 4])
  assert.equal(value(s, k('speed')), 40)
  assert.equal(value(s, k('strike:unarmed:jaws')), 6) // finesse: Dex 3 + 2 + 1
  assert.equal(value(s, k('strike-damage:unarmed:jaws')), 2)
  assert.deepEqual(pet(s).attacks.map((a) => [a.name, a.text]), [['jaws', '1d8+2 piercing']])
  assert.deepEqual(stat(s, k('ac')).lines.map((l) => [l.label, l.value]), [['Base', 10], ['Dexterity', 3], ['Trained', 2], ['Level', 1]])
  assert.equal(s.view.sheet.stats.hp.value !== 14, true)
})

const druid = async (level, feats = {}) => {
  const s = await open()
  s.apply({ type: 'setLevel', level })
  choose(s, { class: 'Druid', 'granted:class:druidic-order': 'classFeature:animal-order' })
  return choose(s, feats)
}
const DRUID_16 = { 'class-4': 'feat:mature-animal-companion-druid', 'class-8': 'feat:incredible-companion-druid', 'class-14': 'feat:specialized-companion-druid' }

test('advancement and specialization choices arrive with their feats, at their levels', async () => {
  const s = await druid(16, DRUID_16)
  assert.deepEqual(pet(s).choices.map((c) => [c.key, c.level, c.status]), [
    ['name', 1, 'ok'], ['animal', 1, 'todo'], ['mature', 4, 'ok'], ['incredible', 8, 'todo'], ['spec:0', 14, 'todo'], ['barding', 1, 'ok'],
  ])
  assert.equal(pet(s).choices.find((c) => c.key === 'incredible').options.length >= 2, true)
  s.apply({ type: 'setLevel', level: 5 })
  assert.deepEqual(pet(s).choices.filter((c) => c.status === 'planned').map((c) => c.key), ['incredible', 'spec:0'])
  // A planned choice can be made ahead and changes nothing yet.
  set(s, 'animal', 'animal:wolf')
  set(s, 'incredible', 'incredible:nimble')
  assert.equal(value(s, 'pet:companion:perception'), 2 + 4 + 5) // Wis 2, expert, level 5
  assert.equal(pet(s).sub, 'Mature Wolf')
})

test('a nimble, ambusher horse at 16 matches the worked numbers', async () => {
  const s = await druid(16, DRUID_16)
  set(s, 'animal', 'animal:horse')
  set(s, 'incredible', 'incredible:nimble')
  set(s, 'spec:0', 'specialization:ambusher')
  set(s, 'name', 'Dusty')
  // Horse: ancestry HP 8, Str 3 Dex 2 Con 2 Wis 1; mature +1 each; nimble Dex +2, Str/Con/Wis +1; specialized Dex +1; ambusher Dex +1.
  assert.equal(value(s, 'pet:companion:hp'), 8 + (6 + 4) * 16)
  assert.equal(value(s, 'pet:companion:ac'), 10 + 7 + 4 + 16) // unarmored expert
  assert.equal(value(s, 'pet:companion:save:will'), 3 + 6 + 16) // master
  assert.equal(pet(s).attacks[0].text, '3d6+9 bludgeoning') // Str 5, nimble +2 doubled
  assert.equal(pet(s).size, 'Large') // mature grows a Medium horse; a Large one stays
  assert.equal(pet(s).name, 'Dusty')
})

test('an option that cannot be taken says why', async () => {
  const s = await druid(16, DRUID_16)
  set(s, 'animal', 'animal:wolf')
  const why = (id) => pet(s).choices.find((c) => c.key === 'spec:0').options.find((o) => o.id === id)?.why
  assert.equal(why('specialization:racer'), '')
  assert.equal(why('specialization:racer-flying'), 'Needs a fly Speed')
  // The article follows the sound: an efreeti, a djinni, a marid, a shaitan.
  assert.equal(why('specialization:deep-diver'), 'Only a marid-touched companion')
  assert.equal(why('specialization:steadfast-strider'), 'Only a shaitan-touched companion')
  assert.equal(why('specialization:wildfire-scorcher'), 'Only an efreeti-touched companion')
  assert.equal(why('specialization:wind-chaser'), 'Only a djinni-touched companion')
  assert.equal(why('specialization:auspice'), undefined) // only Auspicious Mount offers it
})

test('barding is worn by the companion and caps its Dexterity', async () => {
  const s = await ranger()
  set(s, 'animal', 'animal:wolf')
  set(s, 'barding', 'equipment:heavy-barding-small-or-medium')
  assert.equal(value(s, 'pet:companion:ac'), 10 + 3 + 2 + 1 + 3)
  assert.equal(s.view.character.pets[0].equipment[0].item.id, 'equipment:heavy-barding-small-or-medium')
  set(s, 'barding', 'barding:none')
  assert.equal(value(s, 'pet:companion:ac'), 16)
})

test('a companion has its own conditions, HP and custom modifiers', async () => {
  const s = await ranger(4)
  set(s, 'animal', 'animal:wolf')
  const [hp, own] = [value(s, 'pet:companion:hp'), value(s, 'hp')]
  s.apply({ type: 'hp', mode: 'damage', amount: 7, who: 'companion', max: hp })
  s.apply({ type: 'conditions', who: 'companion', label: 'c', list: [{ id: 'drained', value: 1 }, { id: 'clumsy', value: 2 }, { id: 'enfeebled', value: 1 }] })
  assert.equal(value(s, 'pet:companion:hp'), hp - 4)
  assert.deepEqual(s.view.hp({ who: 'companion', max: hp - 4 }), { current: hp - 11, max: hp - 4, temp: 0 })
  assert.equal(value(s, 'pet:companion:ac'), 10 + 3 + 2 + 4 - 2)
  assert.equal(stat(s, 'pet:companion:ac').condDelta, -2)
  assert.equal(pet(s).attacks[0].text, '1d8+1 piercing')
  assert.equal(value(s, 'hp'), own)
  s.apply({ type: 'setModifier', stat: 'pet:companion:ac', amount: 1 })
  assert.equal(stat(s, 'pet:companion:ac').lines.at(-1).label, 'Custom modifier')
  assert.equal(value(s, 'pet:companion:ac'), 10 + 3 + 2 + 4 - 2 + 1)
})

test('pet choices are saved, reopened and undone', async () => {
  const s = await ranger()
  set(s, 'animal', 'animal:wolf')
  set(s, 'name', 'Ash')
  assert.deepEqual(s.history.slice(-2), ['Animal companion: Animal Wolf', 'Ash: Name Ash'])
  const document = s.write({ id: '7b0a3b0e-5d4e-4b53-9a3b-1c2d3e4f5a6b', now: '2026-12-26T00:00:00Z' })
  assert.deepEqual(document.choices.pets, [{ key: 'companion', kind: 'animalCompanion', grantedBy: 'class-1', animalCompanion: { animal: { id: 'animal:wolf', name: 'Wolf' } }, name: 'Ash' }])
  assert.equal(document.computed.sheet.stats['pet:companion:ac'].value, 16)
  const again = await open({ document })
  assert.equal(value(again, 'pet:companion:ac'), 16)
  assert.deepEqual(again.view.unresolved, [])
  s.undo()
  s.undo()
  assert.equal(pet(s).stats, null)
  assert.deepEqual(s.view.character.pets, [])
})

test('the companion goes with the feat that gave it, and its choices wait', async () => {
  const s = await ranger()
  set(s, 'animal', 'animal:wolf')
  s.apply({ type: 'choose', slot: 'class-1', value: null })
  assert.deepEqual(s.view.pets, [])
  assert.equal(value(s, 'pet:companion:ac'), undefined)
  choose(s, { 'class-1': 'feat:animal-companion-ranger' })
  assert.equal(value(s, 'pet:companion:ac'), 16)
})

test('a feat planned above the level gives only the choices', async () => {
  const s = await open()
  choose(s, { class: 'Ranger', 'class-6': 'feat:animal-companion-ranger' })
  set(s, 'animal', 'animal:wolf')
  assert.deepEqual(s.view.pets.map((p) => [p.planned, p.stats]), [[true, null]])
  assert.equal(pet(s).choices.find((c) => c.key === 'animal').status, 'planned')
})

// Player Core 2, Cavalier: the dedication's mount, and what Impressive Mount and Incredible Mount do to it (#765).
test('the Cavalier Dedication gives the mount, and its feats advance it', async () => {
  const s = await open()
  s.apply({ type: 'setLevel', level: 8 })
  choose(s, { class: 'Fighter', 'class-2': 'feat:cavalier-dedication', 'class-4': 'feat:impressive-mount', 'class-8': 'feat:incredible-mount' })
  assert.deepEqual(s.view.pets.map((p) => p.kind), ['animalCompanion'])
  assert.deepEqual(pet(s).choices.map((c) => [c.key, c.level, c.status]), [
    ['name', 2, 'ok'], ['animal', 2, 'todo'], ['mature', 4, 'ok'], ['incredible', 8, 'todo'], ['barding', 2, 'ok'],
  ])
  set(s, 'animal', 'animal:horse')
  set(s, 'incredible', 'incredible:savage')
  assert.equal(pet(s).sub, 'Savage Horse')
})

// #963 (F-pets-04): the second companion's Animal choice names the feat that gives it (Player Core 2, Additional Companion),
// not the first companion's Animal Companion at level 1.
test('a second companion names the feat that gives it', async () => {
  const s = await open()
  s.apply({ type: 'setLevel', level: 6 })
  choose(s, { class: 'Druid', 'granted:class:druidic-order': 'classFeature:animal-order', 'class-2': 'feat:beastmaster-dedication', 'class-6': 'feat:additional-companion' })
  assert.deepEqual(s.view.pets.map((p) => p.key), ['companion', 'companion-2'])
  const animal = (key) => pet(s, key).choices.find((c) => c.key === 'animal')
  assert.deepEqual([animal('companion').source, animal('companion').level], ['Animal Companion (level 1)', 1])
  assert.deepEqual([animal('companion-2').source, animal('companion-2').level], ['Additional Companion (level 6)', 6])
})
