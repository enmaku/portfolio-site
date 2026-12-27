// Eidolons through the engine interface. Literal numbers are the remaster cases of docs/critcrafter/fixtures/pet-goldens.md
// section 3, and the sweep holds every type and spread to the sheet function's builder.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { open, choose, give, value, stat } from './testing.js'

const { buildEidolonFor } = createRequire(import.meta.url)('../../../../functions/critcrafter/pets/eidolon.js')
const table = createRequire(import.meta.url)('../../../../functions/critcrafter/data/pets/eidolons.json')

const summoner = async (level = 1, type = 'dragon', feats = {}) => {
  const s = await open()
  if (level > 1) s.apply({ type: 'setLevel', level })
  return choose(s, { class: 'Summoner', 'granted:class:eidolon': `classFeature:${type}-eidolon`, ...feats })
}
const pet = (s) => s.view.pets.find((p) => p.key === 'eidolon')
const set = (s, choice, v) => s.apply({ type: 'pet', pet: 'eidolon', choice, value: v })
const k = (x) => `pet:eidolon:${x}`
const read = (s, ...ids) => ids.map((x) => value(s, k(x)))
const spread = (s, name = 'Brazen', attack = 'eidolonAttack:d8-trip') => { set(s, 'preset', `preset:${name}`); set(s, 'attack:primary', attack); return s }
const CORE = ['ac', 'save:fortitude', 'save:reflex', 'save:will', 'perception', 'strike:unarmed:primary']

test('the eidolon has no numbers until its attribute spread is chosen, and no Hit Points of its own', async () => {
  const s = await summoner()
  assert.equal(pet(s).stats, null)
  assert.equal(pet(s).note, 'Choose an attribute spread')
  spread(s)
  assert.equal(pet(s).sharedHp, true)
  assert.equal(value(s, k('hp')), undefined)
  assert.equal(pet(s).sub, 'Dragon · Brazen')
})

test('every eidolon type in the boundary can be chosen', async () => {
  const s = await open()
  choose(s, { class: 'Summoner' })
  const offered = s.view.choice('granted:class:eidolon').options.map((o) => o.id.replace('classFeature:', '')).sort()
  assert.deepEqual(offered, table.rows.map((r) => r.key).sort())
})

test('a level 1 Dragon eidolon, both spreads (goldens 3.1)', async () => {
  const s = spread(await summoner())
  assert.deepEqual(read(s, ...CORE), [17, 6, 5, 5, 3, 7])
  spread(s, 'Slinking', 'eidolonAttack:d6-deadly-d8-finesse')
  assert.deepEqual(read(s, ...CORE), [18, 6, 7, 5, 3, 7])
  assert.equal(value(s, k('strike:unarmed:secondary')), 7)
  set(s, 'attack:primary', 'eidolonAttack:d8-trip')
  assert.equal(value(s, k('strike:unarmed:primary')), 5)
})

test('proficiencies rise with the class features (goldens 3.3)', async () => {
  const s = spread(await summoner(5))
  assert.deepEqual(read(s, ...CORE), [21, 10, 9, 9, 9, 13])
  s.apply({ type: 'setLevel', level: 11 })
  assert.deepEqual(read(s, ...CORE), [29, 18, 17, 15, 15, 19])
  // Level + rank at each step (Impossible Magic pp. 64-69): Fortitude, Reflex, Will, Perception, unarmed, unarmored.
  const at = (level) => { s.apply({ type: 'setLevel', level }); return ['save:fortitude', 'save:reflex', 'save:will', 'perception', 'strike:unarmed:primary', 'ac'].map((x) => stat(s, k(x)).rank) }
  const expected = [[1, 2, 1, 2, 1, 1, 1], [3, 2, 1, 2, 2, 1, 1], [5, 2, 1, 2, 2, 2, 1], [9, 2, 2, 2, 2, 2, 1], [11, 3, 2, 2, 2, 2, 2], [13, 3, 2, 2, 2, 3, 2], [15, 3, 2, 3, 2, 3, 2], [19, 3, 2, 3, 2, 3, 3], [20, 3, 2, 3, 2, 3, 3]]
  for (const [level, ...ranks] of expected) assert.deepEqual(at(level), ranks, `level ${level}`)
})

test('boosts at 5, 10, 15 and 20 and the transcendence attribute, with the half boost from +4', async () => {
  const s = spread(await summoner(20))
  const boost = (at) => set(s, `boosts:${at}`, ['attribute:str', 'attribute:dex', 'attribute:con', 'attribute:wis'])
  const mods = () => ['str', 'dex', 'con', 'wis', 'int'].map((a) => pet(s).mods[a])
  assert.deepEqual(mods(), [4, 2, 1, 0, 1])
  boost(5)
  assert.deepEqual(mods(), [4, 3, 2, 1, 1])
  boost(10)
  assert.deepEqual(mods(), [5, 4, 3, 2, 1])
  boost(15); boost(20)
  assert.deepEqual(mods(), [6, 5, 4, 4, 1])
  set(s, 'transcendence', 'attribute:wis')
  assert.equal(pet(s).mods.wis, 5)
  // A level not reached counts nothing.
  s.apply({ type: 'setLevel', level: 4 })
  assert.deepEqual(mods(), [4, 2, 1, 0, 1])
  assert.equal(pet(s).choices.find((c) => c.key === 'boosts:5').status, 'planned')
})

test('Strike damage: one die, Strength and weapon specialization by proficiency', async () => {
  const s = spread(await summoner(1))
  set(s, 'damage:primary', 'damage:piercing')
  set(s, 'form:primary', 'Jaws')
  const texts = () => pet(s).attacks.map((a) => `${a.name}: ${a.text}`)
  assert.deepEqual(texts(), ['Jaws: 1d8+4 piercing', 'Secondary: 1d6+4 physical'])
  s.apply({ type: 'setLevel', level: 7 })
  assert.equal(pet(s).attacks[0].text, '1d8+6 piercing')
  s.apply({ type: 'setLevel', level: 15 })
  assert.equal(pet(s).attacks[0].text, '1d8+10 piercing')
})

test('the attacks are written to the record as the character format has them', async () => {
  const s = spread(await summoner())
  set(s, 'form:primary', 'Jaws')
  set(s, 'damage:primary', 'damage:piercing')
  set(s, 'damage:secondary', 'damage:slashing')
  const record = s.view.character.pets.find((p) => p.key === 'eidolon')
  assert.deepEqual(record.eidolon, {
    type: { id: 'classFeature:dragon-eidolon', name: 'Dragon Eidolon' }, preset: 'Brazen',
    attacks: [{ role: 'primary', name: 'Jaws', option: 'eidolonAttack:d8-trip', damageType: 'piercing' }, { role: 'secondary', name: 'Secondary', option: 'eidolonAttack:secondary', damageType: 'slashing' }],
  })
  assert.deepEqual(s.view.unresolved, [])
})

test('each primary attack profile is named and told apart in words, not by its traits alone', async () => {
  // Impossible Magic p. 70 names none of the seven statistics ("1d8 damage (choose one of disarm, nonlethal, shove, or
  // trip)"); it leaves the form (claw, jaws, horn…) to the player. So each leads with its trait and the details pane says
  // what that trait does: four share "1d8" and must not read alike, and the form is not asked until afterwards.
  const s = spread(await summoner())
  const row = () => pet(s).choices.find((c) => c.key === 'attack:primary')
  const options = row().options
  assert.equal(new Set(options.map((o) => o.name)).size, 7)
  assert.deepEqual(options.map((o) => o.name), ['Disarm (1d8)', 'Nonlethal (1d8)', 'Shove (1d8)', 'Trip (1d8)', 'Fatal d10 (1d6)', 'Forceful sweep (1d6)', 'Deadly finesse (1d6)'])
  for (const o of options) {
    assert.match(o.fx, /A primary unarmed attack dealing 1d\d damage\. /, o.name)
    assert.match(o.fx, /Its form \(claw, jaws, horn…\) is chosen below\.$/, o.name)
  }
  // The names are the only change: the dice and traits the engine deals with stay as the rules give them.
  const rules = [[8, ['disarm']], [8, ['nonlethal']], [8, ['shove']], [8, ['trip']], [6, ['fatal d10']], [6, ['forceful', 'sweep']], [6, ['deadly d8', 'finesse']]]
  for (const [i, o] of options.entries()) {
    set(s, 'attack:primary', o.id)
    assert.equal(row().value, o.name)
    const attack = pet(s).attacks[0]
    assert.deepEqual([attack.dice.faces, attack.traits], rules[i], o.name)
  }
})

test('skills use the character’s proficiency with the eidolon’s attributes', async () => {
  const s = spread(await summoner(3))
  // Nature is not trained by a Dragon eidolon of no chosen tradition; Intimidation is, and it uses the eidolon's Cha +1.
  assert.equal(value(s, k('skill:intimidation')), 1 + 2 + 3)
  assert.equal(value(s, k('skill:athletics')), stat(s, 'skill:athletics').rank ? 4 + stat(s, 'skill:athletics').rank * 2 + 3 : 4)
})

test('a Summoner Dedication eidolon shares the character’s ranks and starts a step lower (goldens 3.6)', async () => {
  const s = await open()
  s.apply({ type: 'setLevel', level: 6 })
  choose(s, { class: 'Fighter', 'class-2': 'feat:summoner-dedication' })
  const slot = s.view.plan.find((p) => /eidolon/.test(p.id) && p.kind === 'pick').id
  choose(s, { [slot]: 'classFeature:beast-eidolon', 'class-6': 'feat:expert-combat-eidolon' })
  spread(s)
  const own = (key) => stat(s, key).rank * 2 + 6
  assert.deepEqual(read(s, 'save:fortitude', 'save:reflex', 'save:will', 'perception'), [3 + own('save:fortitude'), 2 + own('save:reflex'), 1 + own('save:will'), 1 + own('perception')])
  assert.equal(value(s, k('strike:unarmed:primary')), 4 + 4 + 6)
  assert.equal(value(s, k('ac')), 10 + 2 + 2 + 6 + 2)
  s.apply({ type: 'setLevel', level: 4 })
  assert.equal(pet(s).mods.str, 3)
})

test('automatic bonus progression reaches the eidolon: AC, saves, attacks, dice, Perception and skills', async () => {
  const s = spread(await summoner(9))
  const ids = [...CORE, 'skill:athletics']
  const before = read(s, ...ids)
  s.apply({ type: 'setVariant', key: 'abp', on: true })
  const slot = s.view.plan.find((p) => p.id === 'abp-skill-3')
  assert.ok(slot)
  choose(s, { 'abp-skill-3': 'athletics' })
  // Level 9: defense +1, save +1, Perception +1, attack +1, two dice, skill +1.
  assert.deepEqual(read(s, ...ids).map((v, i) => v - before[i]), [1, 1, 1, 1, 1, 1, 1])
  assert.match(pet(s).attacks[0].text, /^2d8/)
})

test('the armor’s runes reach its AC and saves, and invested handwraps’ its Strikes', async () => {
  const s = spread(await summoner(9))
  const before = read(s, ...CORE)
  give(s, { armor: 'equipment:explorers-clothing', wraps: 'equipment:handwraps-of-mighty-blows' })
  s.apply({ type: 'etchRune', uid: 'armor', slot: 'potency', value: 1, free: true })
  s.apply({ type: 'etchRune', uid: 'armor', slot: 'resilient', value: 1, free: true })
  s.apply({ type: 'equip', uid: 'armor', on: true })
  s.apply({ type: 'invest', uid: 'wraps', on: true })
  assert.deepEqual(read(s, ...CORE).map((v, i) => v - before[i]), [1, 1, 1, 1, 0, 1])
})

test('an invested weapon in hand shares its runes', async () => {
  const s = spread(await summoner(9))
  set(s, 'damage:primary', 'damage:slashing')
  const before = value(s, k('strike:unarmed:primary'))
  give(s, { sword: 'equipment:longsword' })
  s.apply({ type: 'etchRune', uid: 'sword', slot: 'potency', value: 1, free: true })
  s.apply({ type: 'etchRune', uid: 'sword', slot: 'striking', value: 1, free: true })
  s.apply({ type: 'etchRune', uid: 'sword', slot: 'property', value: 'equipment:flaming', free: true })
  s.apply({ type: 'equip', uid: 'sword', on: true })
  assert.equal(value(s, k('strike:unarmed:primary')), before)
  s.apply({ type: 'invest', uid: 'sword', on: true })
  assert.equal(value(s, k('strike:unarmed:primary')), before + 1)
  assert.equal(pet(s).attacks[0].text, '2d8+6 slashing + 1d6 fire')
})

test('evolution feats change its Speeds, senses, size, reach and attacks', async () => {
  const s = spread(await summoner(8, 'beast', {}))
  choose(s, { 'class-2': 'feat:alacritous-action', 'class-4': 'feat:vibration-sense', 'class-8': 'feat:hulking-size' })
  assert.equal(value(s, k('speed')), 35)
  assert.equal(pet(s).size, 'Large')
  assert.deepEqual(pet(s).senses, ['low-light vision', 'tremorsense (imprecise) 30 feet'])
  assert.ok(pet(s).attacks[0].traits.includes('reach 10 feet'))
  choose(s, { 'class-2': 'feat:ranged-combatant' })
  choose(s, { 'class-2#rangedCombatant': 'fire' })
  assert.equal(pet(s).attacks.at(-1).text, '1d4+4 fire')
})

test('it keeps conditions of its own, and drained costs no Hit Points', async () => {
  const s = spread(await summoner())
  const hp = value(s, 'hp')
  s.apply({ type: 'conditions', who: 'eidolon', list: [{ id: 'frightened', value: 1 }, { id: 'drained', value: 1 }] })
  assert.equal(value(s, k('ac')), 16)
  assert.equal(stat(s, 'ac').condDelta, undefined)
  assert.equal(value(s, 'hp'), hp)
})

test('every type and spread agrees with the sheet function before boosts', async () => {
  // It gives no numbers for Elemental and Swarm, whose spreads differ in more than Str and Dex; here the spread is chosen.
  const types = table.rows.filter((r) => !['Elemental Eidolon', 'Swarm Eidolon'].includes(r.name))
  for (const row of types) {
    const s = await summoner(5, row.key.replace(/-eidolon$/, ''))
    const build = { class: 'Summoner', level: 5, specials: [row.name], feats: [], proficiencies: {}, abilities: {} }
    const { card } = buildEidolonFor(build, row.name.replace(/ Eidolon$/, ''))
    for (const preset of card.presets) {
      spread(s, preset.label, 'eidolonAttack:d6-deadly-d8-finesse')
      const fort = row.presets.find((p) => p.name === preset.label)
      assert.deepEqual(read(s, 'ac', 'save:reflex'), [preset.ac.value, preset.reflex.value], `${row.name} ${preset.label}`)
      assert.equal(value(s, k('strike:unarmed:primary')), preset.attacks[0].bonus.value)
      assert.equal(value(s, k('save:fortitude')), fort.con + 9)
    }
    assert.equal(value(s, k('speed')), row.speeds.land)
  }
})
