// The Barbarian beyond its ladder (Player Core 2 pg. 70-75 and pg. 176): instincts, Rage's situational numbers, the multiclass
// archetype and the class feats' prerequisites.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, give, value, stat, status } from '../testing.js'
import { character } from '../ladders/ladder.js'
import { prerequisiteOf } from '../prerequisites/parse.js'

const INSTINCT = 'granted:class:instinct'
const barbarian = async (instinct, level, choices = {}) => {
  const s = await character({ class: 'Barbarian', key: 'str', choices: { [INSTINCT]: `${instinct} Instinct` } })
  s.apply({ type: 'setLevel', level })
  choose(s, choices)
  return give(s, { sword: 'equipment:greatsword' })
}
const strike = (s, uid = 'sword') => s.view.sheet.strikes.find((x) => x.uid === uid)
const situational = (s, uid) => (stat(s, strike(s, uid).damage).situational || []).map((m) => [m.label, m.value])
const rage = (s, uid) => situational(s, uid).filter(([label]) => !/^(Critical|Mighty Rage)/.test(label)).map(([, v]) => v)
const facts = (s) => s.view.sheet.situational.map((f) => f.label)

test("Rage's damage is situational, at the instinct's number and specialization's", async () => {
  // Fury: 3, then 7 with specialization and 13 with greater (pg. 75).
  for (const [level, extra] of [[1, 3], [7, 7], [15, 13]]) {
    const s = await barbarian('Fury', level)
    assert.deepEqual(rage(s), [extra], `fury at ${level}`)
    assert.ok(!stat(s, strike(s).damage).lines.some((l) => /Rage/.test(l.label)))
  }
})

test('an instinct you may use or not while raging shows its damage beside the plain Rage', async () => {
  // Plain Rage is 2; Dragon draconic rage 4/8/16, Spirit 3/7/13, Ligneous and Decay 6/10/18 (pg. 74-75; Severed at the Root).
  for (const [instinct, numbers, choices] of [['Dragon', [4, 8, 16], { [`${INSTINCT}#dragon`]: 'Cinder' }], ['Spirit', [3, 7, 13]], ['Decay', [6, 10, 18]], ['Ligneous', [6, 10, 18]]]) {
    for (const [i, level] of [1, 7, 15].entries()) {
      const s = await barbarian(instinct, level, choices)
      assert.deepEqual(rage(s), [2, numbers[i] - 2], `${instinct} at ${level}`)
    }
  }
})

test("Mighty Rage's first Strike is Rage again, from level 11", async () => {
  const mighty = async (level) => situational(await barbarian('Fury', level)).filter(([label]) => label === 'Mighty Rage')
  assert.deepEqual(await mighty(10), [])
  assert.deepEqual(await mighty(11), [['Mighty Rage', 7]])
})

test('superstition: 3 while raging and 4 against a caster, then 7 and 8, 13 and 16', async () => {
  for (const [level, plain, caster] of [[1, 3, 4], [7, 7, 8], [15, 13, 16]]) {
    const s = await barbarian('Superstition', level)
    assert.deepEqual(rage(s), [plain, caster - plain], `level ${level}`)
  }
})

test('a giant instinct barbarian with a larger weapon: 6, 10 and 18', async () => {
  for (const [level, larger] of [[1, 6], [7, 10], [15, 18]]) {
    const s = await barbarian('Giant', level)
    assert.deepEqual(rage(s), [2, larger - 2], `level ${level}`)
  }
})

test("an animal's unarmed attacks are there while raging, with their own Rage damage", async () => {
  const s = await barbarian('Animal', 7, { [`${INSTINCT}#animalInstinct`]: 'Bear' })
  const bear = s.view.sheet.strikes.filter((x) => x.uid.startsWith('unarmed:instinct'))
  assert.deepEqual(bear.map((x) => [x.name, x.situational]), [['Jaws', true], ['Claw', true]])
  assert.deepEqual(rage(s, bear[0].uid), [5])
  assert.deepEqual(rage(s, bear[1].uid), [2]) // halved for agile
  assert.deepEqual(rage(s), [2])
})

test('Rage gives temporary Hit Points; brutality, critical specialization with melee Strikes while raging', async () => {
  const five = await barbarian('Fury', 5)
  assert.ok(facts(five).includes(`${5 + five.view.sheet.attributes.con.modifier} temporary Hit Points`))
  assert.match(situational(five).map(([l]) => l).join('\n'), /Critical specialization \(sword\), when Brutality applies/)
  const one = await barbarian('Fury', 1)
  assert.doesNotMatch(situational(one).map(([l]) => l).join('\n'), /Critical specialization/)
})

test('raging resistance is 3 plus Constitution, against what the instinct says', async () => {
  const s = await barbarian('Giant', 9, { [`${INSTINCT}#energy`]: 'Fire' })
  const n = 3 + s.view.sheet.attributes.con.modifier
  for (const label of [`Resistance Fire ${n}`, `Resistance Bludgeoning ${n}`]) assert.ok(facts(s).includes(label), label)
  assert.ok(!facts(await barbarian('Giant', 8)).some((l) => l.startsWith('Resistance')))
})

const option = (s, slot, name) => s.view.choice(slot).options.find((o) => o.name === name)
const WIZARD = { ancestry: 'Human', heritage: 'Versatile Human', background: 'Farmhand', class: 'Wizard' }
const multiclass = async (level, instinct = 'Fury') => {
  const s = choose(await open(), WIZARD)
  choose(s, { 'boosts-1': { ancestry: ['str', 'int'], background: ['str'], backgroundFree: ['con'], class: ['int'], free: ['str', 'dex', 'con', 'int'] } })
  s.apply({ type: 'setLevel', level })
  choose(s, { 'class-2': 'Barbarian Dedication' })
  choose(s, { 'granted:class-2': `${instinct} Instinct` })
  return s
}

test('Barbarian Dedication gives Rage, an instinct without its abilities, Athletics or another skill, and -1 AC while raging', async () => {
  const s = await multiclass(2)
  assert.equal(status(s, 'class-2'), 'ok')
  assert.ok(s.view.sheet.entries.some((e) => e.entry.id === 'action:rage'))
  assert.ok(s.view.sheet.entries.some((e) => e.entry.id === 'classFeature:fury-instinct'))
  assert.equal(stat(s, 'skill:athletics').rank, 1)
  assert.ok(stat(s, 'ac').situational.some((m) => m.value === -1))
  // Farmhand had Athletics already.
  choose(s, { 'granted:class-2:trained': ['stealth'] })
  assert.equal(stat(s, 'skill:stealth').rank, 1)
  // Someone who wasn't trained in it gets no second skill.
  const scholar = choose(await open(), { ...WIZARD, background: 'Scholar' })
  scholar.apply({ type: 'setLevel', level: 2 })
  choose(scholar, { 'class-2': 'Barbarian Dedication' })
  assert.equal(scholar.view.slot('granted:class-2:trained'), null)
  give(s, { sword: 'equipment:greatsword' })
  assert.deepEqual(rage(s), [2]) // fury's 3 is the instinct ability
  assert.deepEqual(s.view.plan.filter((x) => x.id.startsWith('granted:granted:class-2')), [])
})

test('Instinct Ability gives the ability of the instinct, and no specialization', async () => {
  const fury = await multiclass(8)
  choose(fury, { 'class-4': 'Instinct Ability' })
  assert.ok(fury.view.slot('granted:class-4') || fury.view.plan.some((x) => x.id.startsWith('granted:class-4')))
  give(fury, { sword: 'equipment:greatsword' })
  assert.deepEqual(rage(fury), [3])

  const animal = await multiclass(14, 'Animal')
  choose(animal, { 'granted:class-2#animalInstinct': 'Wolf' })
  assert.ok(!animal.view.sheet.strikes.some((x) => x.uid.startsWith('unarmed:instinct')))
  choose(animal, { 'class-4': 'Instinct Ability' })
  const jaws = animal.view.sheet.strikes.find((x) => x.uid.startsWith('unarmed:instinct'))
  assert.equal(jaws.name, 'Jaws')
  assert.deepEqual(rage(animal, jaws.uid), [2])
})

test("Basic and Advanced Fury give barbarian feats, Advanced at half your level and more than once", async () => {
  const s = await multiclass(12)
  choose(s, { 'class-4': 'Basic Fury' })
  const basic = s.view.choice('granted:class-4').options.map((o) => o.name)
  assert.ok(basic.includes('Sudden Charge') && basic.includes('No Escape'))
  assert.ok(!basic.includes('Swipe'))
  choose(s, { 'class-6': 'Advanced Fury', 'class-12': 'Advanced Fury' })
  assert.deepEqual(s.view.plan.filter((x) => x.label === 'Advanced Fury feat').map((x) => x.id), ['granted:class-6:feat', 'granted:class-12:feat'])
  assert.equal(option(s, 'granted:class-6:feat', 'Swipe').status, 'high') // barbarian level 3
  assert.equal(option(s, 'granted:class-12:feat', 'Swipe').status, 'ok')
})

test("the archetype's Resiliency and Juggernaut's Fortitude, and feats that name the instinct", async () => {
  const s = await multiclass(12, 'Giant')
  const before = value(s, 'hp')
  choose(s, { 'class-4': 'Barbarian Resiliency' })
  assert.equal(value(s, 'hp'), before + 6)
  choose(s, { 'class-6': 'Advanced Fury' }) // not without Basic Fury
  assert.equal(status(s, 'class-6'), 'unmet')
  choose(s, { 'class-6': 'Basic Fury', 'class-8': 'Advanced Fury' })
  assert.equal(option(s, 'granted:class-8:feat', "Giant's Stature").status, 'high')
  assert.notEqual(option(s, 'granted:class-8:feat', 'Raging Thrower').status, 'unmet')

  const f = await character({ class: 'Ranger', key: 'str' })
  f.apply({ type: 'setLevel', level: 12 })
  choose(f, { 'class-2': 'Barbarian Dedication' })
  choose(f, { 'class-12': "Juggernaut's Fortitude" })
  assert.equal(stat(f, 'save:fortitude').rank, 3)
})

test("every barbarian feat's prerequisites are read", async () => {
  const { book } = (await open()).view
  const unread = book.list('feat').filter((e) => e.system.traits?.value?.includes('barbarian'))
    .flatMap((e) => (e.system.prerequisites?.value || []).filter((p) => JSON.stringify(prerequisiteOf(book, p.value)).includes('unread:') && !p.value.includes('low-light vision')).map((p) => `${e.name}: ${p.value}`))
  assert.deepEqual(unread, [])
})

test('Animal Skin raises unarmored defense and caps Dexterity while raging; Raging Thrower adds Rage to thrown Strikes', async () => {
  const s = await barbarian('Animal', 6, { [`${INSTINCT}#animalInstinct`]: 'Bear' })
  choose(s, { 'class-6': 'Animal Skin' })
  assert.equal(s.view.sheet.proficiencies.defenses.unarmored, 2)
  assert.ok(stat(s, 'ac').situational.some((m) => m.value === 2))

  const t = await barbarian('Fury', 2)
  give(t, { javelin: 'equipment:javelin' })
  assert.deepEqual(rage(t, 'javelin'), [])
  choose(t, { 'class-2': 'Raging Thrower' })
  assert.deepEqual(rage(t, 'javelin'), [3])
})

test('Scouring Rage asks for an instinct that changes the damage type', async () => {
  for (const [instinct, expected] of [['Spirit', 'ok'], ['Fury', 'unmet']]) {
    const s = await barbarian(instinct, 6)
    assert.equal(option(s, 'class-6', 'Scouring Rage').status, expected, instinct)
  }
})

test('Invulnerable Rager: heavy armor keeps pace with medium', async () => {
  for (const [level, rank] of [[8, 1], [13, 2], [19, 3]]) {
    const s = await barbarian('Fury', level, { 'class-8': 'Invulnerable Rager' })
    assert.equal(s.view.sheet.proficiencies.defenses.heavy, rank, `level ${level}`)
  }
})
