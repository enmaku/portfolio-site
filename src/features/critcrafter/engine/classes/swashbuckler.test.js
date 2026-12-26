// The Swashbuckler beyond its ladder (Player Core 2 pg. 158-163 and the Swashbuckler archetype, pg. 182): styles, panache's Speed
// and precise strike, Stylish Tricks, the multiclass archetype and the class feats' prerequisites.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, give, value, stat, status } from '../testing.js'
import { hero } from '../ladders/ladder.js'
import { prerequisiteOf } from '../prerequisites/parse.js'

const STYLE = 'granted:class:swashbucklers-style'
const TRICKS = 'stylish-tricks'
const swashbuckler = async (style = 'Braggart', level = 1, choices = {}) => {
  const s = await hero({ class: 'Swashbuckler', key: 'dex', choices: { [STYLE]: style } })
  s.apply({ type: 'setLevel', level })
  choose(s, choices)
  return give(s, { rapier: 'equipment:rapier', dagger: 'equipment:dagger', sword: 'equipment:longsword' })
}
const strike = (s, uid) => s.view.sheet.strikes.find((x) => x.uid === uid)
const lines = (s, key) => (stat(s, key).situational || []).map((m) => [m.label, m.value])
const firm = (s, key) => stat(s, key).lines.map((l) => [l.label, l.value])
const damage = (s, uid) => lines(s, strike(s, uid).damage)
const labelled = (list, re) => list.filter(([label]) => re.test(label))
const option = (s, slot, name) => s.view.choice(slot).options.find((o) => o.name === name)
const has = (s, id) => s.view.sheet.entries.some((e) => e.entry.id === id)

const STYLES = {
  Battledancer: ['performance', 'Perform', 'feat:fascinating-performance'],
  Braggart: ['intimidation', 'Demoralize'],
  Fencer: ['deception', 'Create a Diversion'],
  Gymnast: ['athletics', 'Grapple'],
  Rascal: ['thievery', 'Dirty Trick', 'feat:dirty-trick'],
  Wit: ['diplomacy', 'Bon Mot', 'feat:bon-mot'],
}

test('each style trains its skill, gives its feat and adds Stylish Combatant to its actions', async () => {
  for (const [style, [skill, action, feat]] of Object.entries(STYLES)) {
    const s = await swashbuckler(style)
    assert.equal(stat(s, `skill:${skill}`).rank, 1, style)
    assert.deepEqual(labelled(lines(s, `skill:${skill}`), new RegExp(`Stylish.*${action}`)).map(([, v]) => v), [1], style)
    assert.deepEqual(labelled(lines(s, 'skill:acrobatics'), /Stylish.*Tumble Through/).map(([, v]) => v), [1], style)
    if (feat) assert.ok(has(s, feat), style)
  }
  const s = await swashbuckler('Braggart', 9)
  assert.deepEqual(labelled(lines(s, 'skill:intimidation'), /Stylish/).map(([, v]) => v), [2])
  assert.deepEqual(labelled(lines(s, 'skill:athletics'), /Stylish/), [])
})

test('Speed: half of Vivacious Speed without panache, and with panache as situational', async () => {
  for (const [level, without, panache] of [[1, 25, 5], [3, 30, 10], [7, 30, 15], [11, 35, 20], [15, 35, 25], [19, 40, 30]]) {
    const s = await swashbuckler('Braggart', level)
    assert.equal(value(s, 'speed'), without, `level ${level}`)
    assert.deepEqual(labelled(lines(s, 'speed'), /panache/i).map(([, v]) => v), [panache], `level ${level}`)
  }
})

test('Precise Strike: flat damage on agile or finesse Strikes, the finisher dice situational', async () => {
  for (const [level, n] of [[1, 2], [5, 3], [9, 4], [13, 5], [17, 6]]) {
    const s = await swashbuckler('Braggart', level)
    for (const uid of ['rapier', 'dagger']) {
      assert.deepEqual(labelled(firm(s, strike(s, uid).damage), /Precise/), [['Precise Strike', n]], `${uid} ${level}`)
      assert.equal(labelled(damage(s, uid), new RegExp(`finisher.*${n}d6`)).length, 1, `${uid} ${level}`)
    }
    assert.deepEqual(labelled(firm(s, strike(s, 'sword').damage), /Precise/), [])
    assert.deepEqual(labelled(damage(s, 'sword'), /Precise/), [])
  }
})

test("the gymnast's exemplary finisher shows only on weapons that can finish", async () => {
  const s = await swashbuckler('Gymnast', 9)
  assert.equal(labelled(damage(s, 'rapier'), /Exemplary/).length, 1)
  assert.equal(labelled(damage(s, 'sword'), /Exemplary/).length, 0)
})

test('Stylish Tricks: a skill increase and a restricted skill feat at 3, 7 and 15', async () => {
  const s = await swashbuckler('Fencer', 20)
  const increases = s.view.plan.filter((x) => x.label === 'Stylish Tricks skill increase')
  assert.deepEqual(increases.map((x) => x.level), [3, 7, 15])
  const feats = s.view.plan.filter((x) => x.label === 'Stylish Tricks feat')
  assert.deepEqual(feats.map((x) => [x.id, x.level]), [['skill-3', 3], ['skill-7', 7], ['skill-15', 15]])

  const [first, second] = increases.map((x) => x.id)
  assert.equal(first, `skill-increase-3:${TRICKS}`)
  const open = s.view.choice(first).options.filter((o) => !o.why).map((o) => o.id)
  assert.deepEqual(open, ['acrobatics', 'deception'])
  choose(s, { 'skill-increase-3': 'deception', [first]: 'acrobatics', [second]: 'deception' })
  assert.equal(stat(s, 'skill:acrobatics').rank, 2)
  assert.equal(stat(s, 'skill:deception').rank, 3)

  assert.equal(option(s, 'skill-7', 'Cat Fall').status, 'ok')
  assert.equal(option(s, 'skill-7', 'Lengthy Diversion').status, 'ok')
  assert.equal(option(s, 'skill-7', 'Titan Wrestler').status, 'other')
  assert.equal(option(s, 'skill-6', 'Titan Wrestler').status === 'other', false)
})

test('Flamboyant Athlete, Elegant Buckler and Flying Blade', async () => {
  const s = await swashbuckler('Gymnast', 4, { 'class-4': 'Flamboyant Athlete' })
  assert.deepEqual(s.view.sheet.situational.filter((x) => /Speed/.test(x.label)).map((x) => x.label), ['Climb Speed half your land Speed', 'Swim Speed half your land Speed'])

  const b = give(await swashbuckler('Braggart', 4, { 'class-1': 'Elegant Buckler' }), { buckler: 'equipment:buckler' })
  b.apply({ type: 'equip', uid: 'buckler', on: true })
  const before = value(b, 'ac')
  b.apply({ type: 'raise', uid: 'buckler', on: true })
  assert.equal(value(b, 'ac'), before + 2)
})

test("every swashbuckler feat's prerequisites are read", async () => {
  const { book } = (await open()).view
  const unread = book.list('feat').filter((e) => e.system.traits?.value?.includes('swashbuckler'))
    .flatMap((e) => (e.system.prerequisites?.value || []).filter((p) => JSON.stringify(prerequisiteOf(book, p.value)).includes('unread:')).map((p) => `${e.name}: ${p.value}`))
  assert.deepEqual(unread, [])
})

test('prerequisites that name a class option are checked', async () => {
  const s = await swashbuckler('Braggart', 14, { 'class-4': 'Flamboyant Athlete' })
  assert.equal(option(s, 'class-10', 'Reflexive Riposte').status, 'ok')
  assert.equal(option(s, 'class-6', 'Precise Finisher').status, 'ok')
  assert.equal(option(s, 'class-8', 'Flashy Roll').status, 'unmet')
  assert.equal(option(s, 'class-1', 'Flying Blade').status, 'ok')
})

const WIZARD = { ancestry: 'Human', heritage: 'Versatile Human', background: 'Farmhand', class: 'Wizard' }
const multiclass = async (level, style = 'Braggart', background = 'Farmhand', skills) => {
  const s = choose(await open(), { ...WIZARD, background })
  choose(s, { 'boosts-1': { ancestry: ['dex', 'int'], background: [background === 'Farmhand' ? 'con' : 'int'], backgroundFree: ['cha'], class: ['int'], free: ['str', 'dex', 'cha', 'int'] } })
  if (skills) choose(s, { 'skills:class': skills })
  s.apply({ type: 'setLevel', level })
  choose(s, { 'class-2': 'Swashbuckler Dedication' })
  choose(s, { 'granted:class-2': style })
  return s
}

test('Swashbuckler Dedication: panache, Stylish Combatant, a skill and class DC, nothing else of the style', async () => {
  for (const [style, [skill, , feat]] of Object.entries(STYLES)) {
    const s = await multiclass(2, style)
    assert.ok(has(s, 'classFeature:panache') && has(s, 'classFeature:stylish-combatant'), style)
    assert.ok(!has(s, 'classFeature:precise-strike'), style)
    if (feat) assert.ok(!has(s, feat), style)
    assert.equal(stat(s, `skill:${skill}`).rank, skill === 'athletics' ? 1 : 0, style)
    choose(s, { 'class-2#skill': skill === 'athletics' ? 'acrobatics' : skill })
    assert.equal(stat(s, `skill:${skill}`).rank, 1, style)
    assert.equal(s.view.choice('class-2#extraSkill'), null, style)
    assert.equal(value(s, 'speed'), 25, style)
    assert.deepEqual(labelled(lines(s, 'speed'), /panache/i).map(([, v]) => v), [5], style)
  }
})

test('trained in Acrobatics and the style skill already, the dedication trains another skill', async () => {
  const s = await multiclass(2, 'Braggart', 'Scholar', ['acrobatics', 'intimidation'])
  assert.equal(s.view.choice('class-2#skill'), null)
  choose(s, { 'class-2#extraSkill': 'stealth' })
  assert.equal(stat(s, 'skill:stealth').rank, 1)
})

test("Finishing Precision, Swashbuckler's Speed and Riposte, Evasiveness", async () => {
  const s = give(await multiclass(12), { rapier: 'equipment:rapier' })
  choose(s, { 'class-2#skill': 'acrobatics', 'class-4': 'Finishing Precision', 'class-6': "Swashbuckler's Riposte", 'class-8': "Swashbuckler's Speed" })
  assert.deepEqual(labelled(firm(s, strike(s, 'rapier').damage), /Precise/), [['Precise Strike', 1]])
  assert.equal(labelled(damage(s, 'rapier'), /finisher.*1d6/).length, 1)
  assert.ok(has(s, 'action:basic-finisher') && has(s, 'action:opportune-riposte'))
  assert.equal(value(s, 'speed'), 30)
  assert.deepEqual(labelled(lines(s, 'speed'), /panache/i).map(([, v]) => v).sort((a, b) => a - b), [5, 10])
})

test('Basic and Advanced Flair give swashbuckler feats, Advanced at half your level', async () => {
  const s = await multiclass(12)
  choose(s, { 'class-4': 'Basic Flair' })
  const basic = s.view.choice('granted:class-4').options.map((o) => o.name)
  assert.ok(basic.includes('Flashy Dodge') && !basic.includes('Precise Finisher'))
  choose(s, { 'class-6': 'Advanced Flair', 'class-12': 'Advanced Flair' })
  assert.deepEqual(s.view.plan.filter((x) => x.label === 'Advanced Flair feat').map((x) => x.id), ['granted:class-6:feat', 'granted:class-12:feat'])
  assert.equal(option(s, 'granted:class-6:feat', 'Precise Finisher').status, 'high') // swashbuckler level 3
  assert.equal(option(s, 'granted:class-12:feat', 'Precise Finisher').status === 'high', false)
  assert.equal(status(s, 'class-12'), 'ok')
})

test('Flying Blade gives a thrown agile weapon precise strike in the first range increment', async () => {
  const s = give(await swashbuckler('Braggart', 5, { 'class-1': 'Flying Blade' }), { dart: 'equipment:dart' })
  assert.deepEqual(labelled(damage(s, 'dart'), /^Precise Strike$/).map(([, v]) => v), [3])
  const without = give(await swashbuckler('Braggart', 5), { dart: 'equipment:dart' })
  assert.deepEqual(labelled(damage(without, 'dart'), /Precise/), [])
})
