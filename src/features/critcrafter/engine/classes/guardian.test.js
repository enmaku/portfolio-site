// The Guardian beyond its ladder (Pathfinder Battlecry!, Guardian class and Guardian archetype): Guardian's Armor, taunt feats,
// Guardian Mastery's Reflex, the class feats that change numbers, the multiclass archetype and prerequisites.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, give, value, stat, status } from '../testing.js'
import { character } from '../ladders/ladder.js'
import { prerequisiteOf } from '../prerequisites/parse.js'
import { gearAt } from '../numbers/stats/index.js'

const equip = (s, uid) => s.apply({ type: 'equip', uid, on: true })
const guardian = async (level = 1, choices = {}) => {
  const s = await character({ class: 'Guardian', key: 'str' })
  s.apply({ type: 'setLevel', level })
  choose(s, choices)
  return give(s, { plate: 'equipment:full-plate', half: 'equipment:half-plate', mail: 'equipment:breastplate', boss: 'equipment:shield-boss', sword: 'equipment:greatsword' })
}
const has = (s, id) => s.view.sheet.entries.some((e) => e.entry.id === id)
const resisted = (s) => s.view.sheet.defences.resistances.map((r) => [r.type, r.value, r.from])
const moment = (s, key) => stat(s, key).situational.map((l) => [l.label, l.value])
const option = (s, slot, name) => s.view.choice(slot).options.find((o) => o.name === name)

test("Guardian's Armor resists physical damage in medium or heavy armor: 1 and half the level", async () => {
  const s = await guardian()
  assert.deepEqual(resisted(s), [])
  for (const [level, amount] of [[1, 1], [5, 3], [10, 6], [15, 8], [20, 11]]) {
    s.apply({ type: 'setLevel', level })
    equip(s, 'plate')
    assert.deepEqual(resisted(s), [['physical', amount, "Guardian's Armor"]], `level ${level}`)
  }
  equip(s, 'mail')
  assert.equal(resisted(s).length, 1)
  give(s, { leather: 'equipment:leather-armor' }) // light armor gives nothing
  equip(s, 'leather')
  assert.deepEqual(resisted(s), [])
})

test('Taunt and Intercept Attack come at level 1, and taunt feats can be taken', async () => {
  const s = await guardian()
  assert.ok(has(s, 'action:taunt') && has(s, 'action:intercept-attack') && has(s, 'feat:shield-block') && !has(s, 'feat:diehard'))
  choose(s, { 'class-1': 'Long-Distance Taunt' })
  assert.equal(status(s, 'class-1'), 'ok')
  s.apply({ type: 'setLevel', level: 8 })
  choose(s, { 'class-8': 'Group Taunt' })
  assert.equal(status(s, 'class-8'), 'ok')
  assert.ok(has(s, 'feat:diehard'))
})

test("Guardian Mastery: the armor's bonus in place of Dexterity on Reflex saves against damage, one more with bulwark", async () => {
  const s = await guardian(19)
  const flat = value(s, 'save:reflex')
  // Dex +4: full plate is 6 and bulwark 1, half plate 5, a breastplate 4.
  equip(s, 'plate')
  assert.deepEqual(moment(s, 'save:reflex'), [['Guardian Mastery, instead of Dex', 3]])
  equip(s, 'half')
  assert.deepEqual(moment(s, 'save:reflex'), [['Guardian Mastery, instead of Dex', 1]])
  equip(s, 'mail')
  assert.deepEqual(moment(s, 'save:reflex'), [])
  assert.equal(value(s, 'save:reflex'), flat)
})

test('Mighty Bulwark puts +4 in place of Dexterity on every Reflex save, and Guardian Mastery adds on top for damage', async () => {
  const s = await guardian(19, { 'class-8': 'Mighty Bulwark' })
  const before = value(s, 'save:reflex')
  equip(s, 'plate')
  assert.equal(value(s, 'save:reflex'), before) // Dex +4 already
  assert.ok(stat(s, 'save:reflex').lines.some((l) => l.label === 'Mighty Bulwark' && l.value === 4))
  assert.deepEqual(moment(s, 'save:reflex'), [['Guardian Mastery, instead of Mighty Bulwark', 3]])
})

test('Unyielding Force raises the armor resistance to 6 and half the level', async () => {
  const s = await guardian(20, { 'class-20': 'Unyielding Force' })
  equip(s, 'plate')
  assert.deepEqual(resisted(s), [['physical', 16, 'Unyielding Force']])
})

test('Sure-Footed: no clumsy penalty to AC, in medium or heavy armor only', async () => {
  const s = await guardian(10, { 'class-10': 'Sure-Footed' })
  s.apply({ type: 'conditions', list: [{ id: 'clumsy', value: 2 }], label: 'x' })
  const penalty = () => stat(s, 'ac').lines.find((l) => l.cond === 'clumsy').value
  assert.equal(penalty(), -2)
  equip(s, 'plate')
  assert.equal(penalty(), 0)
  assert.equal(stat(s, 'save:reflex').lines.find((l) => l.cond === 'clumsy').value, -2)
})

test('Shield Warfare steps up the die of a shield boss, Raise Haft gives two-handed weapons parry', async () => {
  const s = await guardian(2, { 'class-1': 'Shield Warfare', 'class-2': 'Raise Haft' })
  equip(s, 'boss')
  const boss = s.view.sheet.strikes.find((x) => x.uid === 'boss')
  assert.equal(stat(s, boss.damage).damage.faces, 8)
  equip(s, 'sword')
  const sword = gearAt(s.view.build, s.view.build.at(2)).find((g) => g.uid === 'sword')
  assert.ok(sword.entry.system.traits.value.includes('parry'))
})

const WIZARD = { ancestry: 'Human', heritage: 'Versatile Human', background: 'Farmhand', class: 'Wizard' }
const multiclass = async (level, cls = 'Wizard', background = 'Farmhand') => {
  const s = choose(await open(), { ...WIZARD, class: cls, background })
  choose(s, { 'boosts-1': { ancestry: ['str', 'con'], background: ['str'], backgroundFree: ['con'], class: [cls === 'Wizard' ? 'int' : 'str'], free: ['str', 'dex', 'con', 'wis'] } })
  s.apply({ type: 'setLevel', level })
  return choose(s, { 'class-2': 'Guardian Dedication' })
}
const armor = (s) => s.view.sheet.proficiencies.defenses

test('Guardian Dedication gives Taunt, the guardian class DC, light and medium armor, and Athletics or another skill', async () => {
  const s = await multiclass(2)
  assert.equal(status(s, 'class-2'), 'ok')
  assert.ok(has(s, 'action:taunt'))
  assert.equal(stat(s, 'class-dc:guardian').rank, 1)
  assert.deepEqual([armor(s).light, armor(s).medium, armor(s).heavy], [1, 1, 0])
  // Farmhand trains Athletics: one skill is chosen instead, and the dedication asks nothing else.
  assert.deepEqual(s.view.plan.filter((x) => x.level === 2 && x.id.includes('class-2')).map((x) => x.id), ['class-2', 'granted:class-2:trained'])
  choose(s, { 'granted:class-2:trained': ['stealth'] })
  assert.equal(stat(s, 'skill:stealth').rank, 1)
  const scholar = await multiclass(2, 'Wizard', 'Scholar')
  assert.equal(scholar.view.slot('granted:class-2:trained'), null)
  assert.equal(stat(scholar, 'skill:athletics').rank, 1)
})

test('already trained in light and medium armor, the dedication trains heavy armor', async () => {
  const s = await multiclass(2, 'Barbarian')
  assert.deepEqual([armor(s).light, armor(s).medium, armor(s).heavy], [1, 1, 1])
  // The class's expert medium armor reaches it too.
  s.apply({ type: 'setLevel', level: 13 })
  assert.deepEqual([armor(s).medium, armor(s).heavy], [2, 2])
})

test('expert unarmored defense at 13 or later makes the dedication armor expert', async () => {
  const s = await multiclass(12)
  assert.deepEqual([armor(s).light, armor(s).medium], [1, 1])
  s.apply({ type: 'setLevel', level: 13 })
  assert.deepEqual([armor(s).light, armor(s).medium, armor(s).heavy], [2, 2, 0])
})

test('Basic and Advanced Defender give guardian feats, Advanced at half your level and more than once', async () => {
  const s = await multiclass(12)
  choose(s, { 'class-4': 'Basic Defender' })
  const basic = s.view.choice('granted:class-4').options.map((o) => o.name)
  assert.ok(basic.includes('Shielding Taunt') && basic.includes('Larger Than Life (Guardian)'))
  assert.ok(!basic.includes('Shield Wallop'))
  choose(s, { 'class-6': 'Advanced Defender', 'class-12': 'Advanced Defender' })
  assert.deepEqual(s.view.plan.filter((x) => x.label === 'Advanced Defender feat').map((x) => x.id), ['granted:class-6:feat', 'granted:class-12:feat'])
  assert.equal(option(s, 'granted:class-6:feat', 'Stomp Ground').status, 'high') // guardian level 3
  assert.equal(option(s, 'granted:class-12:feat', 'Stomp Ground').status, 'ok')
})

test("the archetype's Resiliency, Intercept, Armored Resistance and Ironclad Fortitude", async () => {
  const s = await multiclass(14, 'Fighter')
  const before = value(s, 'hp')
  choose(s, { 'class-4': 'Guardian Resiliency' })
  assert.equal(value(s, 'hp'), before + 6) // 3 for each of the dedication and itself
  choose(s, { 'class-6': "Guardian's Intercept", 'class-8': 'Armored Resistance', 'class-12': 'Ironclad Fortitude' })
  for (const slot of ['class-6', 'class-8', 'class-12']) assert.equal(status(s, slot), 'ok', slot)
  assert.equal(value(s, 'hp'), before + 15)
  assert.ok(has(s, 'action:intercept-attack'))
  assert.equal(stat(s, 'save:fortitude').rank, 3)
  give(s, { plate: 'equipment:full-plate' })
  equip(s, 'plate')
  // Only while intercepting, so it is listed and not added.
  assert.deepEqual(s.view.sheet.situational.filter((x) => x.kind === 'resistance').map((x) => x.label), ['Resistance Physical 7'])
})

test("prerequisites that name the guardian's feats and dedication are checked", async () => {
  const s = await guardian(8)
  assert.equal(option(s, 'class-2', 'Phalanx Formation').status, 'ok')
  assert.equal(option(s, 'class-6', 'Lock Down').status, 'unmet')
  assert.equal(option(s, 'class-6', 'Disarming Intercept').status, 'ok')
  assert.equal(option(s, 'class-8', 'Repositioning Block').status, 'ok')
  choose(s, { 'class-2': 'Hampering Stance' })
  assert.equal(option(s, 'class-6', 'Lock Down').status, 'ok')
})

test("every guardian feat's prerequisites are read", async () => {
  const { book } = (await open()).view
  // Knight Vigilant Dedication is outside the boundary: not checked for anyone who isn't a guardian.
  const unread = book.list('feat').filter((e) => e.system.traits?.value?.includes('guardian') || /Guardian|Defender|Armored Resistance|Ironclad/.test(e.name))
    .flatMap((e) => (e.system.prerequisites?.value || []).filter((p) => JSON.stringify(prerequisiteOf(book, p.value)).includes('unread:')).map((p) => `${e.name}: ${p.value}`))
  assert.deepEqual(unread, ['Phalanx Formation: Guardian or Knight Vigilant Dedication'])
})
