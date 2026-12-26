// Construct companions through the engine interface. Literal numbers are those of docs/critcrafter/fixtures/pet-goldens.md,
// section 4, and Guns & Gears pg. 17 and 32-33; the sweep holds the engine to the sheet function's builder.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import Ajv2020 from 'ajv/dist/2020.js'
import addFormats from 'ajv-formats'
import { open, choose, value, stat } from './testing.js'
import { hpOffer } from './conditions/index.js'

const schema = JSON.parse(readFileSync(new URL('../../../../public/critcrafter/schema/character/v1.json', import.meta.url), 'utf8'))
const ajv = new Ajv2020({ strict: true, allowUnionTypes: true, strictRequired: false, strictTypes: false, allErrors: true })
addFormats(ajv)
const validate = ajv.compile(schema)

const inventor = async (level, feats = {}) => {
  const s = await open()
  if (level > 1) s.apply({ type: 'setLevel', level })
  return choose(s, { class: 'Inventor', 'granted:class:innovation': 'Construct Innovation', ...feats })
}
const pet = (s) => s.view.pets.find((p) => p.key === 'construct')
const row = (s, key) => pet(s).choices.find((c) => c.key === key)
const set = (s, choice, v) => s.apply({ type: 'pet', pet: 'construct', choice, value: v })
const mod = (s, slot, name) => set(s, `mod:${slot}`, name && `constructModification:${name}`)
const at = (s, id) => value(s, `pet:construct:${id}`)
const summary = (s) => ['hp', 'ac', 'save:fortitude', 'save:reflex', 'save:will', 'perception'].map((x) => at(s, x))
const strikes = (s) => pet(s).attacks.map((a) => [a.name, value(s, a.attack), a.text])
const FEATS = { 'class-4': 'feat:advanced-construct-companion', 'class-8': 'feat:incredible-construct-companion', 'class-14': 'feat:paragon-companion' }
const upTo = (level) => Object.fromEntries(Object.entries(FEATS).filter(([slot]) => Number(slot.split('-')[1]) <= level))

test('a prototype construct has its numbers without any choice', async () => {
  const s = await inventor(1)
  assert.deepEqual(s.view.pets.map((p) => [p.key, p.kind, p.sub, p.grantedBy]), [['construct', 'construct', 'Prototype construct · Construct Innovation', 'granted:class:innovation']])
  assert.deepEqual(summary(s), [18, 16, 5, 6, 4, 4])
  assert.deepEqual(strikes(s), [['Fist', 6, '1d8+3 bludgeoning'], ['Spike', 6, '1d6+3 piercing or slashing']])
  assert.deepEqual([at(s, 'speed'), pet(s).size, at(s, 'skill:acrobatics'), at(s, 'skill:athletics'), at(s, 'skill:stealth')], [25, 'Small or Medium', 6, 6, 3])
  assert.equal(pet(s).repairOnly, true)
})

test('advanced, incredible and paragon have the right numbers at their levels', async () => {
  const five = await inventor(5, upTo(5))
  assert.deepEqual(summary(five), [55, 21, 12, 13, 11, 11])
  assert.deepEqual(strikes(five), [['Fist', 11, '2d8+4 bludgeoning'], ['Spike', 11, '2d6+4 piercing or slashing']])
  assert.deepEqual([at(five, 'skill:intimidation'), at(five, 'skill:stealth'), at(five, 'skill:survival'), pet(five).size], [7, 11, 9, 'Small, Medium or Large'])

  const eight = await inventor(8, upTo(8))
  assert.deepEqual(summary(eight), [10 + 11 * 8, 10 + 6 + 2 + 8, 5 + 4 + 8, 6 + 4 + 8, 4 + 4 + 8, 4 + 4 + 8])
  assert.deepEqual(strikes(eight)[0], ['Fist', 6 + 2 + 8, '2d8+8 bludgeoning'])
  assert.equal(at(eight, 'skill:athletics'), 6 + 4 + 8)
  assert.ok(pet(eight).attacks[0].traits.includes('magical'))

  const fourteen = await inventor(14, upTo(14))
  assert.deepEqual(summary(fourteen), [178, 35, 26, 27, 25, 25])
  assert.deepEqual(strikes(fourteen)[0], ['Fist', 25, '3d8+11 bludgeoning'])
  assert.equal(at(fourteen, 'skill:acrobatics'), 7 + 6 + 14)
  assert.equal(pet(fourteen).sub, 'Paragon construct · Construct Innovation')
})

test('a planned advancement changes nothing yet', async () => {
  const s = await inventor(8, upTo(8))
  s.apply({ type: 'setLevel', level: 3 })
  assert.deepEqual(summary(s), [10 + 8 * 3, 10 + 3 + 2 + 3, 7, 8, 6, 6])
  assert.deepEqual(pet(s).choices.map((c) => [c.key, c.level, c.status]), [
    ['name', 1, 'ok'], ['mod:initial', 1, 'todo'], ['mod:breakthrough', 7, 'planned'], ['mod:revolutionary', 15, 'planned'],
  ])
})

test('the Prototype Companion feat gives one without modifications', async () => {
  const s = await open()
  choose(s, { class: 'Inventor', 'granted:class:innovation': 'Weapon Innovation', 'class-1': 'feat:prototype-companion' })
  assert.deepEqual(pet(s).choices.map((c) => c.key), ['name'])
  assert.equal(pet(s).sub, 'Prototype construct · Prototype Companion')
  assert.equal(at(s, 'hp'), 18)
})

test('initial modifications change the numbers they affect', async () => {
  const s = await inventor(5, upTo(5))
  mod(s, 'initial', 'projectile-launcher')
  assert.deepEqual(strikes(s)[2], ['Projectile Launcher', 11, '2d4+2 bludgeoning'])
  mod(s, 'initial', 'projectile-launcher-piercing')
  assert.equal(strikes(s)[2][2], '2d4+2 piercing')
  mod(s, 'initial', 'accelerated-mobility')
  assert.equal(at(s, 'speed'), 40)
  mod(s, 'initial', 'amphibious-construction')
  assert.equal(at(s, 'speed:swim'), 25)
  mod(s, 'initial', 'increased-size')
  assert.equal(pet(s).size, 'Large')
  mod(s, 'initial', 'sensory-array')
  assert.deepEqual(pet(s).senses, ['low-light vision', 'darkvision', 'tremorsense (imprecise) 30 feet'])
  mod(s, 'initial', 'wonder-gears')
  assert.deepEqual([at(s, 'skill:intimidation'), stat(s, 'pet:construct:skill:stealth').rank], [9, 2]) // already trained: expert
  mod(s, 'initial', null)
  assert.equal(at(s, 'skill:intimidation'), 7)
})

test('breakthrough and revolutionary modifications, their prerequisites and Miracle Gears', async () => {
  const s = await inventor(15, upTo(15))
  const why = (slot, name) => row(s, `mod:${slot}`).options.find((o) => o.id === `constructModification:${name}`)?.why
  assert.equal(why('breakthrough', 'marvelous-gears'), 'Needs Wonder Gears')
  assert.equal(why('breakthrough', 'flight-chassis'), undefined) // revolutionary
  assert.equal(why('revolutionary', 'miracle-gears'), 'Needs Marvelous Gears')
  const hp = at(s, 'hp')
  mod(s, 'breakthrough', 'durable-construction')
  assert.equal(at(s, 'hp'), hp + 15)
  mod(s, 'initial', 'accelerated-mobility')
  mod(s, 'breakthrough', 'climbing-limbs')
  assert.equal(at(s, 'speed:climb'), 20)
  mod(s, 'revolutionary', 'flight-chassis')
  assert.equal(at(s, 'speed:fly'), 25)
  mod(s, 'revolutionary', 'resistant-coating')
  assert.match(pet(s).abilities.find((a) => a[0] === 'Defences')[1], /all damage 5/)
  mod(s, 'breakthrough', 'antimagic-construction')
  assert.match(stat(s, 'pet:construct:ac').situational.at(-1).label, /against spells/)

  mod(s, 'initial', 'wonder-gears')
  mod(s, 'breakthrough', 'marvelous-gears')
  assert.equal(stat(s, 'pet:construct:skill:survival').rank, 4) // master, a step more for Revolutionary Innovation
  mod(s, 'revolutionary', 'miracle-gears')
  assert.equal(row(s, 'gearSkills').status, 'todo')
  set(s, 'gearSkills', ['constructSkill:arcana', 'constructSkill:society'])
  assert.equal(at(s, 'skill:arcana'), -2 + 8 + 15)
  assert.equal(row(s, 'gearSkills').status, 'ok')

  // A pick whose prerequisite is gone stays, does nothing and is asked for again.
  mod(s, 'initial', 'sensory-array')
  assert.equal(stat(s, 'pet:construct:skill:survival').rank, 1)
  assert.deepEqual(['mod:breakthrough', 'mod:revolutionary'].map((k) => [row(s, k).value, row(s, k).status]), [['Marvelous Gears', 'todo'], ['Miracle Gears', 'todo']])
})

test('Offensive Boost and Manifold Modifications', async () => {
  const s = await inventor(9, { 'class:offensive-boost#offensiveBoostDamage': 'electricity', 'class-8': 'feat:manifold-modifications' })
  assert.equal(strikes(s)[0][2], '1d8+3 bludgeoning plus 1d6 electricity')
  mod(s, 'initial', 'sensory-array')
  assert.equal(row(s, 'mod:manifold').options.find((o) => o.id === 'constructModification:sensory-array').why, 'Already chosen')
  mod(s, 'manifold', 'accelerated-mobility')
  assert.deepEqual([at(s, 'speed'), pet(s).senses.length], [40, 3])
})

test('a construct takes no condition it is immune to, and no nonlethal knock-out', async () => {
  const s = await inventor(5)
  const hp = at(s, 'hp')
  s.apply({ type: 'conditions', who: 'construct', label: 'c', list: [
    ...['drained', 'doomed', 'sickened'].map((id) => ({ id, value: 2 })), ...['fatigued', 'paralyzed', 'unconscious'].map((id) => ({ id })),
    { id: 'persistent', detail: '1d6 bleed' }, { id: 'persistent', detail: '1d6 fire' }, { id: 'clumsy', value: 1 },
  ] })
  assert.deepEqual(s.view.conditions('construct').map((c) => c.id), ['persistent', 'clumsy'])
  assert.equal(at(s, 'hp'), hp)
  assert.deepEqual(hpOffer([], 5, 0, pet(s).immune).options.map((o) => o.label), ['Hit: dying 1', 'Critical hit: dying 2'])
})

test('a night doesn’t repair a construct; an extended rest does', async () => {
  const s = await inventor(5)
  const max = at(s, 'hp')
  s.apply({ type: 'hp', mode: 'damage', amount: 20, who: 'construct', max })
  s.apply({ type: 'hp', mode: 'temp', amount: 3, who: 'construct', max })
  const pets = [{ who: 'construct', max, con: 2, repairOnly: true }]
  for (const kind of ['8h', '24h']) {
    s.apply({ type: 'rest', kind, pets })
    assert.deepEqual(s.view.hp({ who: 'construct', max }), { current: max - 20, max, temp: 0 })
  }
  s.apply({ type: 'rest', kind: 'extended', pets })
  assert.equal(s.view.hp({ who: 'construct', max }).current, max)
})

test('construct choices are saved, reopened and undone', async () => {
  const s = await inventor(5)
  mod(s, 'initial', 'projectile-launcher')
  set(s, 'name', 'Rivet')
  const document = s.write({ id: '7b0a3b0e-5d4e-4b53-9a3b-1c2d3e4f5a6b', now: '2026-12-26T00:00:00Z' })
  assert.deepEqual(document.choices.pets, [{
    key: 'construct', kind: 'construct', grantedBy: 'granted:class:innovation', name: 'Rivet',
    construct: { modifications: { initial: { id: 'constructModification:projectile-launcher', name: 'Projectile Launcher (bludgeoning)' } } },
  }])
  assert.ok(validate(document), JSON.stringify(validate.errors))
  const again = await open({ document })
  assert.equal(again.view.pets[0].attacks.length, 3)
  assert.deepEqual(again.view.unresolved, [])
  s.undo()
  s.undo()
  assert.equal(pet(s).attacks.length, 2)
  assert.deepEqual(s.view.character.pets, [])
})
