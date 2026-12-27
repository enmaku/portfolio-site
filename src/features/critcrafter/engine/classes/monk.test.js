// The Monk beyond its ladder (Player Core 2 pg. 144-153 and the Monk archetype, pg. 180): Path to Perfection, stances and
// their unarmed attacks, qi spells, the multiclass archetype and the class feats' prerequisites.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, give, value, stat, status } from '../testing.js'
import { character } from '../ladders/ladder.js'
import { prerequisiteOf } from '../prerequisites/parse.js'

const monk = async (level = 1, choices = {}) => {
  const s = await character({ class: 'Monk', key: 'dex' })
  s.apply({ type: 'setLevel', level })
  return choose(s, choices)
}
const strike = (s, name) => s.view.sheet.strikes.find((x) => x.name === name)
const dice = (s, name) => strike(s, name)?.text
const situational = (s, key) => (stat(s, key).situational || []).map((m) => [m.label, m.value])
const firm = (s, key) => stat(s, key).lines.map((l) => [l.label, l.value])
const of = (list, re) => list.filter(([label]) => re.test(label))
const option = (s, slot, name) => s.view.choice(slot).options.find((o) => o.name === name)
const has = (s, id) => s.view.sheet.entries.some((e) => e.entry.id === id)

test('Powerful Fist: the fist deals 1d6', async () => {
  const s = await monk(1)
  assert.match(dice(s, 'Fist'), /^1d6/)
})

test('Path to Perfection: each step offers only what the book allows', async () => {
  const s = await monk(15)
  const names = (slot) => s.view.choice(slot).options.filter((o) => !o.why).map((o) => o.id)
  choose(s, { 'class:path-to-perfection#pathToPerfection': 'will' })
  assert.deepEqual(names('class:second-path-to-perfection#pathToPerfection').sort(), ['fortitude', 'reflex'])
  choose(s, { 'class:second-path-to-perfection#pathToPerfection': 'fortitude' })
  assert.deepEqual(names('class:third-path-to-perfection#pathToPerfection').sort(), ['fortitude', 'will'])
  choose(s, { 'class:third-path-to-perfection#pathToPerfection': 'will' })
  assert.deepEqual(['fortitude', 'reflex', 'will'].map((x) => stat(s, `save:${x}`).rank), [3, 2, 4])
})

// [feat, level, Strike, damage die and type]
const STANCES = [
  ['Crane Stance', 1, 'Crane Wing', /^1d6.* bludgeoning/],
  ['Dragon Stance', 1, 'Dragon Tail', /^1d10.* bludgeoning/],
  ['Flood Stance', 1, 'Flooded River', /^1d8.* bludgeoning/],
  ['Mountain Stance', 1, 'Falling Stone', /^1d8.* bludgeoning/],
  ['Reflective Ripple Stance', 1, 'Flowing Wave', /^1d6.* bludgeoning/],
  ['Rushing Goat Stance', 1, 'Ramming Horn', /^1d8.* bludgeoning/],
  ['Stumbling Stance', 1, 'Stumbling Swing', /^1d8.* bludgeoning/],
  ['Tiger Stance', 1, 'Tiger Claw', /^1d8.* slashing/],
  ['Twisting Petal Stance', 1, 'Gale Blossom', /^1d6.* slashing/],
  ['Wolf Stance', 1, 'Wolf Jaw', /^1d8.* piercing/],
  ['Cobra Stance', 4, 'Cobra Fang', /^1d4.* piercing/],
  ['Ironblood Stance', 8, 'Iron Sweep', /^1d8.* bludgeoning/],
  ['Kaiju Stance', 8, 'Shattering Earth', /^1d8.* bludgeoning/],
  ['Tangled Forest Stance', 8, 'Lashing Branch', /^1d8.* slashing/],
  ['Clinging Shadows Initiate', 8, 'Shadow Grasp', /^1d4.* void/],
  ['Wild Winds Initiate', 8, 'Wind Crash', /^1d6.* bludgeoning/],
]

test('every stance gives its unarmed attack, marked as there only in the stance', async () => {
  for (const [feat, level, name, damage] of STANCES) {
    const s = await monk(level, { 'skills:class': ['deception'] })
    choose(s, { [`class-${level === 1 ? 1 : level}`]: feat })
    assert.match(dice(s, name) ?? '', damage, feat)
    assert.equal(strike(s, name).situational, true, feat)
    assert.equal(strike(s, 'Fist').situational ?? false, false, feat)
  }
})

test("a stance's bonuses are situational, never added", async () => {
  const s = await monk(8, { 'class-1': 'Mountain Stance', 'class-4': 'Cobra Stance' })
  assert.deepEqual(of(situational(s, 'ac'), /Mountain/).map(([, v]) => v), [4])
  assert.deepEqual(of(situational(s, 'speed'), /Mountain/).map(([, v]) => v), [-5])
  assert.deepEqual(of(situational(s, 'save:fortitude'), /Cobra/).map(([, v]) => v), [1])
  assert.deepEqual(of(firm(s, 'ac'), /Mountain/), [])
  const caps = () => s.view.sheet.situational.filter((x) => /Dexterity cap/.test(x.label)).map((x) => x.label)
  assert.deepEqual(caps(), ['Dexterity cap to AC 0'])
  choose(s, { 'class-6': 'Mountain Stronghold' })
  assert.deepEqual(caps(), ['Dexterity cap to AC 1'])
})

test('Tiger Slash, Wolf Drag and Crane Flutter change their stance', async () => {
  const s = await monk(6, { 'class-1': 'Tiger Stance', 'class-6': 'Tiger Slash' })
  assert.equal(status(s, 'class-6'), 'ok')
  assert.equal(of(situational(s, strike(s, 'Tiger Claw').damage), /Tiger Slash/).length > 0, true)
  const c = await monk(6, { 'class-1': 'Crane Stance', 'class-6': 'Crane Flutter' })
  assert.deepEqual(of(situational(c, 'ac'), /Crane Flutter/).map(([, v]) => v), [3])
})

test('Monastic Weaponry gives monk weapons the unarmed rank', async () => {
  const s = give(await monk(5, { 'class-1': 'Monastic Weaponry' }), { kama: 'equipment:kama' })
  assert.equal(s.view.rankWith('equipment:kama').rank, 2)
})

test('Qi Spells: a tradition, a spell each time it is taken, and ranks with Monk Expertise and Graceful Legend', async () => {
  const s = await monk(4, { 'class-1': 'Qi Spells' })
  choose(s, { 'class-1#qiTradition': 'occult', 'class-1#qiSpell': 'spell:qi-rush', 'class-2': 'Qi Spells' })
  assert.equal(s.view.choice('class-2#qiTradition'), null)
  choose(s, { 'class-2#qiSpell': 'spell:inner-upheaval' })
  assert.deepEqual(s.view.sheet.focus.spells.map((x) => x.name).sort(), ['Inner Upheaval', 'Qi Rush'])
  assert.equal(s.view.sheet.focus.sources.monk.tradition, 'occult')
  assert.equal(s.view.sheet.focus.pool, 2)
  for (const [level, rank] of [[1, 1], [9, 2], [17, 3]]) {
    s.apply({ type: 'setLevel', level })
    assert.equal(s.view.sheet.focus.sources.monk.rank, rank, `level ${level}`)
  }
})

test('Elemental Fist needs Inner Upheaval', async () => {
  const s = await monk(2, { 'class-1': 'Qi Spells' })
  choose(s, { 'class-1#qiSpell': 'spell:qi-rush' })
  assert.equal(option(s, 'class-2', 'Elemental Fist').status, 'unmet')
  choose(s, { 'class-1#qiSpell': 'spell:inner-upheaval' })
  assert.equal(option(s, 'class-2', 'Elemental Fist').status, 'ok')
})

test('Master of Many Styles needs Reflexive Stance or Opening Stance, not both', async () => {
  const s = await monk(16, { 'class-12': 'Reflexive Stance' })
  assert.equal(option(s, 'class-16', 'Master of Many Styles').status, 'ok')
})

test("every monk feat's prerequisites are read", async () => {
  const { book } = (await open()).view
  const unread = book.list('feat').filter((e) => e.system.traits?.value?.includes('monk'))
    .flatMap((e) => (e.system.prerequisites?.value || []).filter((p) => JSON.stringify(prerequisiteOf(book, p.value)).includes('unread:')).map((p) => `${e.name}: ${p.value}`))
  assert.deepEqual(unread, [])
})

const multiclass = async (level, skills) => {
  const s = choose(await open(), { ancestry: 'Human', heritage: 'Versatile Human', background: 'Farmhand', class: 'Wizard' })
  choose(s, { 'boosts-1': { ancestry: ['str', 'int'], background: ['str'], backgroundFree: ['dex'], class: ['int'], free: ['str', 'dex', 'con', 'int'] } })
  if (skills) choose(s, { 'skills:class': skills })
  s.apply({ type: 'setLevel', level })
  choose(s, { 'boosts-5': { free: ['str', 'dex', 'con', 'int'] } })
  return choose(s, { 'class-2': 'Monk Dedication', 'class-2#attribute': 'str' })
}

test('Monk Dedication: Powerful Fist, a skill and the monk class DC', async () => {
  // Str +2 and Dex +2 from level 5 on, so the dedication at 2 is checked there for its effects only.
  const w = await multiclass(8)
  choose(w, { 'class-2#skill': 'acrobatics' })
  assert.equal(stat(w, 'skill:acrobatics').rank, 1)
  assert.match(dice(w, 'Fist'), /^1d6/)
  assert.ok(stat(w, 'class-dc:monk').rank === 1)
  assert.ok(!has(w, 'classFeature:flurry-of-blows'))
})

test('trained in Acrobatics and Athletics already, Monk Dedication trains a skill of your choice', async () => {
  const w = await multiclass(8, ['acrobatics'])
  assert.equal(w.view.choice('class-2#skill'), null)
  choose(w, { 'class-2#otherSkill': 'stealth' })
  assert.equal(stat(w, 'skill:stealth').rank, 1)
})

test('Basic and Advanced Kata give monk feats, Advanced at half your level', async () => {
  const s = await multiclass(12)
  choose(s, { 'class-4': 'Basic Kata' })
  const basic = s.view.choice('granted:class-4').options.map((o) => o.name)
  assert.ok(basic.includes('Crane Stance') && !basic.includes('Flying Kick'))
  choose(s, { 'granted:class-4': 'Crane Stance', 'class-6': 'Advanced Kata', 'class-12': 'Advanced Kata' })
  assert.ok(strike(s, 'Crane Wing'))
  assert.deepEqual(s.view.plan.filter((x) => x.label === 'Advanced Kata feat').map((x) => x.id), ['granted:class-6:feat', 'granted:class-12:feat'])
  assert.equal(option(s, 'granted:class-6:feat', 'Flying Kick').status, 'high') // monk level 3
  assert.equal(option(s, 'granted:class-12:feat', 'Flying Kick').status, 'ok')
})

test("Resiliency, Monk Moves, Monk's Flurry and Perfection's Path", async () => {
  const s = await multiclass(14)
  const hp = value(s, 'hp')
  choose(s, { 'class-4': 'Monk Resiliency' })
  assert.equal(value(s, 'hp'), hp + 6)
  const speed = value(s, 'speed')
  choose(s, { 'class-8': 'Monk Moves', 'class-10': "Monk's Flurry" })
  assert.equal(value(s, 'speed'), speed + 10)
  assert.ok(has(s, 'action:flurry-of-blows'))
  choose(s, { 'class-12': "Perfection's Path" })
  const open = s.view.choice('class-12#save').options.filter((o) => !o.why).map((o) => o.id)
  assert.deepEqual(open, ['fortitude', 'reflex', 'will']) // a wizard at 12 is expert in all three
  choose(s, { 'class-12#save': 'will' })
  assert.equal(stat(s, 'save:will').rank, 3)
})
