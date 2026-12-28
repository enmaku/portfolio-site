// The Gunslinger beyond its ladder (Guns & Gears (Remastered) pg. 105-127): ways and their deeds, Slinger's Precision, firearms
// and crossbows, the multiclass archetype and the class feats' prerequisites.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, give, stat, status } from '../testing.js'
import { character } from '../ladders/ladder.js'
import { prerequisiteOf } from '../prerequisites/parse.js'
import { itemRank } from '../numbers/itemRank.js'

const WAY = 'granted:class:gunslingers-way'
const gunslinger = async (way = 'Sniper', level = 1, choices = {}) => {
  const s = await character({ class: 'Gunslinger', key: 'dex', choices: { [WAY]: `Way of the ${way}` } })
  s.apply({ type: 'setLevel', level })
  choose(s, choices)
  return give(s, { crossbow: 'equipment:crossbow', arbalest: 'equipment:arbalest', heavy: 'equipment:heavy-crossbow', pistol: 'equipment:clan-pistol', rapier: 'equipment:rapier' })
}
const strike = (s, uid) => s.view.sheet.strikes.find((x) => x.uid === uid)
const lines = (s, key) => (stat(s, key).situational || []).map((m) => [m.label, m.value])
const damage = (s, uid) => lines(s, strike(s, uid).damage)
const has = (s, id) => s.view.sheet.entries.some((e) => e.entry.id === id)
const labelled = (list, re) => list.filter(([label]) => re.test(label))
const option = (s, slot, name) => s.view.choice(slot).options.find((o) => o.name === name)
const precision = (s, uid) => stat(s, strike(s, uid).damage).lines.find((l) => l.label === "Slinger's Precision")?.value

const WAYS = {
  Drifter: { skill: 'acrobatics', first: ['into-the-fray', 'reloading-strike'], advanced: 'finish-the-job', greater: 'drifters-wake' },
  Pistolero: { skill: 'intimidation', first: ['ten-paces', 'raconteurs-reload'], advanced: 'pistoleros-retort', greater: 'grim-swagger' },
  Sniper: { skill: 'stealth', first: ['one-shot-one-kill', 'covered-reload'], advanced: 'vital-shot', greater: 'ghost-shot' },
  Triggerbrand: { skill: 'thievery', first: ['spring-the-trap', 'touch-and-go'], advanced: 'wind-them-up', greater: 'break-them-down' },
  Vanguard: { skill: 'athletics', first: ['living-fortification', 'clear-a-path'], advanced: 'spinning-crush', greater: 'siegebreaker' },
}

test("each way trains its skill and gives its initial deed, slinger's reload and later deeds", async () => {
  for (const [way, w] of Object.entries(WAYS)) {
    const s = await gunslinger(way, 1, way === 'Pistolero' ? { [`${WAY}#skill`]: 'intimidation' } : {})
    assert.equal(stat(s, `skill:${w.skill}`).rank, 1, way)
    for (const id of w.first) assert.ok(has(s, `action:${id}`), `${way}: ${id}`)
    assert.equal(s.view.choice(`${WAY}#extraSkill`), null)
    assert.ok(!has(s, `action:${w.advanced}`))
    s.apply({ type: 'setLevel', level: 15 })
    assert.ok(has(s, `action:${w.advanced}`) && has(s, `action:${w.greater}`), way)
  }
})

test("Slinger's Precision: +2 with a crossbow and 1d4 with a firearm, +3 and 1d6 from Gunslinging Legend", async () => {
  for (const [level, flat, die] of [[1, 2, 4], [12, 2, 4], [13, 3, 6], [20, 3, 6]]) {
    const s = await gunslinger('Sniper', level)
    for (const uid of ['crossbow', 'arbalest', 'heavy']) assert.equal(precision(s, uid), flat, `${uid} at ${level}`)
    assert.match(strike(s, 'pistol').text, new RegExp(`\\+ 1d${die} piercing`), `level ${level}`)
    assert.equal(precision(s, 'pistol'), undefined)
    assert.equal(precision(s, 'rapier'), undefined)
    assert.doesNotMatch(strike(s, 'crossbow').text, /\+ 1d/)
    assert.deepEqual(labelled(damage(s, 'pistol'), /Precision/), [])
  }
})

test('critical specialization with crossbows and firearms from level 5, and no other weapon', async () => {
  const early = await gunslinger('Sniper', 4)
  assert.deepEqual(labelled(damage(early, 'crossbow'), /Critical/), [])
  const s = await gunslinger('Sniper', 5)
  assert.match(labelled(damage(s, 'crossbow'), /Critical/)[0][0], /persistent bleed/)
  assert.match(labelled(damage(s, 'pistol'), /Critical/)[0][0], /stunned 1/)
  assert.deepEqual(labelled(damage(s, 'rapier'), /Critical/), [])
})

test('One Shot, One Kill and Vital Shot are situational, and Ten Paces on initiative', async () => {
  const s = await gunslinger('Sniper', 15)
  assert.equal(labelled(damage(s, 'crossbow'), /One Shot, One Kill: 3d6/).length, 1)
  assert.equal(labelled(damage(s, 'crossbow'), /Vital Shot: 3d6 bleed/).length, 1)
  assert.deepEqual(labelled(damage(s, 'rapier'), /One Shot/), [])
  const p = await gunslinger('Pistolero', 1, { [`${WAY}#skill`]: 'deception' })
  assert.deepEqual(labelled(lines(p, 'initiative'), /Ten Paces/).map(([, v]) => v), [2])
})

test('Hair Trigger and the way feats check their prerequisites', async () => {
  const s = await gunslinger('Sniper', 16)
  assert.equal(option(s, 'class-16', 'Hair Trigger').status, 'ok')
  assert.equal(option(s, 'class-14', 'Headshot').status, 'ok')
  assert.equal(option(s, 'class-14', 'Blast Tackle').status, 'unmet')
  assert.equal(option(s, 'class-14', 'Disruptive Blur').status, 'unmet')
})

test("every gunslinger feat's prerequisites are read", async () => {
  const { book } = (await open()).view
  const unread = book.list('feat').filter((e) => e.system.traits?.value?.includes('gunslinger') || e.system.prerequisites?.value?.some((p) => /Gunslinger|Basic Shooting/.test(p.value)))
    .flatMap((e) => (e.system.prerequisites?.value || []).filter((p) => JSON.stringify(prerequisiteOf(book, p.value)).includes('unread:')).map((p) => `${e.name}: ${p.value}`))
  assert.deepEqual(unread, [])
})

test('Fatal Bullet adds a fatal die, and Flesh Wound is situational', async () => {
  const s = await gunslinger('Sniper', 16, { 'class-12': 'Flesh Wound', 'class-16': 'Fatal Bullet' })
  assert.equal(labelled(damage(s, 'pistol'), /Fatal Bullet: 1d10 piercing on a critical hit/).length, 1)
  assert.deepEqual(labelled(damage(s, 'crossbow'), /Fatal Bullet/), [])
  assert.equal(labelled(damage(s, 'crossbow'), /Flesh Wound/).length >= 1, true)
})

test('Munitions Crafter and Machinist: Crafting, formulas and versatile vials', async () => {
  const s = await gunslinger('Sniper', 6, { 'class-1': 'Munitions Crafter', 'skill-increase-3': 'crafting', 'class-6': 'Munitions Machinist' })
  assert.equal(status(s, 'class-6'), 'ok')
  assert.equal(s.view.sheet.formulas, 5)
  assert.equal(s.view.sheet.resources['versatile-vials'].max, 4)
})

const WIZARD = { ancestry: 'Human', heritage: 'Versatile Human', background: 'Farmhand', class: 'Wizard' }
const multiclass = async (level, way = 'Sniper') => {
  const s = choose(await open(), WIZARD)
  choose(s, { 'boosts-1': { ancestry: ['dex', 'int'], background: ['con'], backgroundFree: ['dex'], class: ['int'], free: ['dex', 'con', 'wis', 'int'] } })
  s.apply({ type: 'setLevel', level })
  choose(s, { 'class-2': 'Gunslinger Dedication' })
  choose(s, { 'granted:class-2': `Way of the ${way}` })
  return give(s, { arbalest: 'equipment:arbalest', crossbow: 'equipment:crossbow' })
}

test('Gunslinger Dedication: the way skill, class DC and martial crossbows as simple ones, but no deeds or precision', async () => {
  const s = await multiclass(2)
  assert.equal(status(s, 'class-2'), 'ok')
  assert.equal(stat(s, 'skill:stealth').rank, 1)
  assert.equal(s.view.sheet.stats['class-dc:gunslinger']?.rank ?? s.view.sheet.proficiencies.classDCs?.gunslinger, 1)
  assert.equal(s.view.rankWith('equipment:arbalest').rank, s.view.rankWith('equipment:crossbow').rank)
  for (const id of ['action:one-shot-one-kill', 'action:covered-reload', 'classFeature:slingers-precision']) assert.ok(!has(s, id), id)
  assert.equal(s.view.choice('granted:class-2#extraSkill'), null)
})

test('a character already trained in the way skill gets another from the dedication', async () => {
  for (const [way, skill] of [['Sniper', 'stealth'], ['Vanguard', 'athletics'], ['Drifter', 'acrobatics'], ['Triggerbrand', 'thievery']]) {
    const s = choose(await open(), { ...WIZARD, background: 'Farmhand' })
    choose(s, { 'boosts-1': { ancestry: ['dex', 'int'], background: ['con'], backgroundFree: ['dex'], class: ['int'], free: ['dex', 'con', 'wis', 'int'] } })
    if (skill !== 'athletics') choose(s, { 'skills:class': [skill] })
    s.apply({ type: 'setLevel', level: 2 })
    choose(s, { 'class-2': 'Gunslinger Dedication' })
    choose(s, { 'granted:class-2': `Way of the ${way}` })
    choose(s, { 'granted:class-2#extraSkill': 'survival' })
    assert.equal(stat(s, 'skill:survival').rank, 1, way)
  }
})

test("Basic and Advanced Shooting, Slinger's Readiness, Practiced Reloads and Eagle Eye", async () => {
  const s = await multiclass(14)
  choose(s, { 'class-4': 'Basic Shooting' })
  const basic = s.view.choice('granted:class-4').options.map((o) => o.name)
  assert.ok(basic.includes('Cover Fire') && basic.includes('Risky Reload'))
  assert.ok(!basic.includes('Scatter Blast'))
  choose(s, { 'class-6': 'Advanced Shooting', 'class-8': "Slinger's Readiness", 'class-10': 'Practiced Reloads' })
  assert.equal(option(s, 'granted:class-6:feat', 'Scatter Blast').status, 'high')
  assert.ok(has(s, 'action:one-shot-one-kill') && has(s, 'action:covered-reload'))
  choose(s, { 'skill-increase-3': 'arcana' })
  choose(s, { 'class-12': 'Eagle Eye' })
  assert.equal(status(s, 'class-12'), 'ok')
  assert.equal(stat(s, 'perception').rank, 3)
})

test('the feats that hold in a moment of play are situational', async () => {
  const s = await gunslinger('Sniper', 14, { 'class-1': 'Crossbow Crack Shot', 'class-6': "Sniper's Aim", 'class-8': 'Stab and Blast', 'class-14': 'Think Twice', 'skill-increase-3': 'intimidation' })
  assert.equal(labelled(damage(s, 'arbalest'), /Crack Shot/).length >= 1, true)
  assert.deepEqual(labelled(damage(s, 'pistol'), /Crack Shot/), [])
  const attack = lines(s, strike(s, 'crossbow').attack)
  for (const name of [/Sniper's Aim/, /Stab and Blast/]) assert.deepEqual(labelled(attack, name).map(([, v]) => v), [2], String(name))
  assert.deepEqual(labelled(lines(s, 'ac'), /Think Twice/).map(([, v]) => v), [4])
})

test('Advanced Shooter brings advanced crossbows and firearms up to the martial ones, and Perfect Readiness quickens', async () => {
  const s = await gunslinger('Sniper', 20, { 'class-6': 'Advanced Shooter', 'class-20': 'Perfect Readiness' })
  assert.ok(has(s, 'condition:quickened'))
  // No advanced crossbow or firearm is in the rules bundle, so the ranks are asked about a stand-in.
  const book = s.view.book
  const advanced = (group) => ({ id: `equipment:${group}-stand-in`, category: 'equipment', foundry: { type: 'weapon' }, system: { category: 'advanced', group, traits: { value: [] } } })
  for (const group of ['crossbow', 'firearm']) assert.equal(itemRank(s.view.build.at(20), book, advanced(group)).rank, 4, group)
  const without = await gunslinger('Sniper', 20)
  assert.equal(itemRank(without.view.build.at(20), book, advanced('crossbow')).rank, 3)
})
