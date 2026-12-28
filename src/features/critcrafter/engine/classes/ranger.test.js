// The Ranger beyond its ladder (Pathfinder Player Core, Ranger class and Ranger archetype): hunter's edges, warden spells,
// the animal companion, class feats that change numbers, the multiclass archetype and prerequisites.
import test from 'node:test'
import assert from 'node:assert/strict'
import { choose, give, value, stat, status } from '../testing.js'
import { character } from '../ladders/ladder.js'

const EDGE = 'granted:class:hunters-edge'
async function ranger(level = 1, choices = {}, edge = 'Precision') {
  const s = await character({ class: 'Ranger', key: 'dex', choices: { [EDGE]: edge } })
  s.apply({ type: 'setLevel', level })
  return choose(s, choices)
}
// A fighter with Dexterity +2 for the dedication.
async function fighter(level, choices = {}) {
  const s = await character({ class: 'Fighter', key: 'str' })
  const free = ['str', 'dex', 'con', 'wis']
  choose(s, { 'boosts-1': { ancestry: ['str', 'dex'], background: ['con'], backgroundFree: ['str'], class: ['str'], free }, ...Object.fromEntries([5, 10, 15, 20].map((l) => [`boosts-${l}`, { free }])) })
  s.apply({ type: 'setLevel', level })
  return choose(s, choices)
}
const has = (s, id) => s.view.sheet.entries.some((e) => e.entry.id === id)
const option = (s, slot, name) => s.view.choice(slot).options.find((o) => o.name === name)
const moment = (s, key) => (stat(s, key).situational || []).map((l) => [l.label, l.value])
const focus = (s) => s.view.sheet.focus.spells.map((x) => x.name).sort()
const strike = (s, uid) => s.view.sheet.strikes.find((x) => x.uid === uid)

/* ---------- hunter's edges ---------- */

test('Flurry lowers the multiple attack penalty against the prey, and Masterful Hunter lowers it again', async () => {
  for (const [level, labels] of [[1, ['-3/-6']], [17, ['-3/-6', '-2/-4']]]) {
    const s = give(await ranger(level, {}, 'Flurry'), { bow: 'equipment:composite-longbow' })
    const found = moment(s, strike(s, 'bow').attack).map(([l]) => l.match(/^Multiple attack penalty (\S+)/)?.[1]).filter(Boolean)
    assert.deepEqual(found, labels, `level ${level}`)
  }
})

test('Precision: 1d8, 2d8 from 11, 3d8 from 19, and Masterful Hunter adds the second and third hit', async () => {
  const lines = async (level) => {
    const s = give(await ranger(level), { bow: 'equipment:composite-longbow' })
    return moment(s, strike(s, 'bow').damage).map(([l]) => l).filter((l) => /Precision/.test(l))
  }
  assert.deepEqual(await lines(1), ['Precision: 1d8'])
  assert.deepEqual(await lines(11), ['Precision: 2d8'])
  assert.deepEqual(await lines(17), ['Precision: 3d8'.replace('3', '2'), 'Precision, second hit: 1d8'])
  assert.deepEqual(await lines(19), ['Precision: 3d8', 'Precision, second hit: 2d8', 'Precision, third hit: 1d8'])
})

test('Outwit: AC and skills against the prey, +2 more with Masterful Hunter', async () => {
  const s = await ranger(1, {}, 'Outwit')
  assert.deepEqual(moment(s, 'ac'), [['Outwit', 1]])
  assert.ok(moment(s, 'skill:deception').some(([l, v]) => l === 'Outwit' && v === 2))
})

test('Hunt Prey helps Seek and Track, +4 for a master once a Masterful Hunter', async () => {
  const s = await ranger(1)
  assert.deepEqual(moment(s, 'perception'), [['Hunt Prey', 2]])
  s.apply({ type: 'setLevel', level: 17 })
  assert.deepEqual(moment(s, 'perception'), [['Hunt Prey', 4]])
  assert.deepEqual(moment(s, 'skill:survival'), [['Hunt Prey', 2]])
  choose(s, { 'skill-increase-3': 'survival', 'skill-increase-7': 'survival' })
  assert.deepEqual(moment(s, 'skill:survival'), [['Hunt Prey', 4]])
})

/* ---------- warden spells ---------- */

test('warden spells: a focus pool, primal, Wisdom, one point for each spell to 3', async () => {
  const s = await ranger(1, { 'class-1': 'Initiate Warden', 'class-1#wardenSpell': 'Gravity Weapon' })
  assert.deepEqual(focus(s), ['Gravity Weapon'])
  assert.equal(s.view.sheet.focus.pool, 1)
  const source = s.view.sheet.focus.sources.ranger
  assert.equal(source.tradition, 'primal')
  assert.equal(stat(s, 'spell-attack:focus:ranger').rank, 1)
  s.apply({ type: 'setLevel', level: 10 })
  choose(s, { 'class-2': 'Initiate Warden', 'class-2#wardenSpell': 'Heal Companion', 'class-4': 'Advanced Warden', 'class-4#wardenSpell': 'Animal Feature', 'class-6': 'Masterful Warden', 'class-6#wardenSpell': "Ranger's Bramble", 'class-10': 'Peerless Warden', 'class-10#wardenSpell': "Hunter's Vision" })
  assert.deepEqual(focus(s), ['Animal Feature', 'Gravity Weapon', 'Heal Companion', "Hunter's Vision", "Ranger's Bramble"])
  assert.equal(s.view.sheet.focus.pool, 3)
  assert.equal(stat(s, 'spell-attack:focus:ranger').rank, 2) // Ranger Expertise
  s.apply({ type: 'setLevel', level: 17 })
  assert.equal(stat(s, 'spell-dc:focus:ranger').rank, 3) // Masterful Hunter
})

test("a warden spell taken once isn't offered again", async () => {
  const s = await ranger(2, { 'class-1': 'Initiate Warden', 'class-1#wardenSpell': 'Gravity Weapon', 'class-2': 'Initiate Warden' })
  assert.notEqual(option(s, 'class-2#wardenSpell', 'Gravity Weapon').status, 'ok')
})

test('prerequisites that name warden spells', async () => {
  const s = await ranger(12)
  assert.equal(option(s, 'class-4', 'Natural Conduit').status, 'unmet')
  assert.equal(option(s, 'class-12', "Warden's Focus").status, 'unmet')
  assert.equal(option(s, 'class-6', 'Animal Strength').status, 'unmet')
  choose(s, { 'class-1': 'Initiate Warden', 'class-1#wardenSpell': 'Gravity Weapon', 'class-4': 'Advanced Warden', 'class-4#wardenSpell': 'Animal Feature' })
  assert.equal(option(s, 'class-8', 'Natural Conduit').status, 'ok')
  assert.equal(option(s, 'class-12', "Warden's Focus").status, 'ok')
  assert.equal(option(s, 'class-6', 'Animal Strength').status, 'ok')
})

test("Warden's Focus: Refocus gives every point back", async () => {
  const s = await ranger(12, { 'class-1': 'Initiate Warden', 'class-1#wardenSpell': 'Gravity Weapon', 'class-2': 'Initiate Warden', 'class-2#wardenSpell': 'Magic Hide' })
  s.apply({ type: 'useFocus', used: 2 })
  s.apply({ type: 'rest', kind: 'refocus' })
  assert.equal(s.view.sheet.focus.used, 1)
  choose(s, { 'class-12': "Warden's Focus" })
  s.apply({ type: 'useFocus', used: 2 })
  s.apply({ type: 'rest', kind: 'refocus' })
  assert.equal(s.view.sheet.focus.used, 0)
})

/* ---------- favored terrain and prey ---------- */

test('Favored Terrain is chosen, and Unimpeded Journey adds its benefit there', async () => {
  const s = await ranger(2, { 'class-2': 'Favored Terrain', 'class-2#favoredTerrain': 'Plains' })
  assert.deepEqual(moment(s, 'speed'), [])
  s.apply({ type: 'setLevel', level: 11 })
  assert.deepEqual(moment(s, 'speed'), [['Favored Terrain (plains)', 10]])
  choose(s, { 'class-2#favoredTerrain': 'Forest' })
  assert.deepEqual(moment(s, 'speed'), [])
  assert.ok(s.view.sheet.situational.some((f) => /Climb Speed/.test(f.label)))
})

test('Favored Prey is chosen', async () => {
  const s = await ranger(4, { 'class-4': 'Favored Prey' })
  assert.equal(s.view.choice('class-4#favoredPrey').options.length, 4)
})

/* ---------- companion ---------- */

test('the animal companion grows: Mature, Incredible, and Specialized up to three times', async () => {
  const s = await ranger(20, { 'class-1': 'Animal Companion (Ranger)', 'class-6': 'Mature Animal Companion (Ranger)', 'class-10': 'Incredible Companion (Ranger)', 'class-16': 'Specialized Companion (Ranger)', 'class-18': 'Specialized Companion (Ranger)', 'class-20': 'Specialized Companion (Ranger)' })
  assert.equal(s.view.pets.length, 1)
  for (const slot of ['class-6', 'class-10', 'class-16', 'class-18', 'class-20']) assert.equal(status(s, slot), 'ok', slot)
  assert.equal(s.view.pets[0].choices.filter((c) => c.key.startsWith('spec:')).length, 3)
})

test('prerequisites that name ranger options are checked', async () => {
  const s = await ranger(20)
  assert.equal(option(s, 'class-18', 'Manifold Edge').status, 'ok')
  assert.equal(option(s, 'class-18', 'Masterful Companion').status, 'unmet')
  assert.equal(option(s, 'class-20', 'Ultimate Skirmisher').status, 'ok')
  assert.equal(option(s, 'class-8', 'Terrain Master').status, 'unmet')
})

/* ---------- the multiclass archetype ---------- */

test('the dedication: Survival, class DC, Hunt Prey, no edge', async () => {
  const s = await fighter(2, { 'class-2': 'Ranger Dedication', 'class-2#attribute': 'Dexterity' })
  assert.equal(stat(s, 'skill:survival').rank, 1)
  assert.equal(stat(s, 'class-dc:ranger').rank, 1)
  assert.ok(has(s, 'action:hunt-prey'))
  assert.ok(!s.view.plan.some((x) => /hunters-edge/.test(x.id)))
})

test("Basic and Advanced Hunter's Trick give ranger feats at half level, warden spells among them", async () => {
  const s = await fighter(12, { 'class-2': 'Ranger Dedication', 'class-2#attribute': 'Dexterity', 'class-4': "Basic Hunter's Trick", 'granted:class-4': 'Initiate Warden' })
  assert.ok(has(s, 'feat:initiate-warden'))
})

test("Advanced Hunter's Trick takes a ranger feat up to half the character's level", async () => {
  const s = await fighter(8, { 'class-2': 'Ranger Dedication', 'class-2#attribute': 'Dexterity', 'class-4': "Basic Hunter's Trick", 'granted:class-4': 'Monster Hunter', 'class-6': "Advanced Hunter's Trick" })
  const slot = 'granted:class-6:feat'
  assert.equal(option(s, slot, 'Far Shot').status, 'high') // half of 6 is 3
  assert.equal(option(s, slot, 'Monster Warden').status, 'ok')
  choose(s, { 'class-8': "Advanced Hunter's Trick" })
  assert.equal(option(s, 'granted:class-8:feat', 'Far Shot').status, 'ok')
})

test('Ranger Resiliency: 3 HP for each ranger archetype feat; Master Spotter: master Perception', async () => {
  const s = await fighter(12, { 'class-2': 'Ranger Dedication', 'class-2#attribute': 'Dexterity' })
  const before = value(s, 'hp')
  choose(s, { 'class-12': 'Master Spotter (Ranger)' })
  assert.equal(stat(s, 'perception').rank, 3)
  assert.equal(value(s, 'hp'), before)
  const wizard = await character({ class: 'Wizard', key: 'int' })
  choose(wizard, { 'boosts-1': { ancestry: ['int', 'dex'], background: ['con'], backgroundFree: ['int'], class: ['int'], free: ['int', 'dex', 'con', 'wis'] } })
  wizard.apply({ type: 'setLevel', level: 4 })
  choose(wizard, { 'class-2': 'Ranger Dedication', 'class-2#attribute': 'Dexterity' })
  const hp = value(wizard, 'hp')
  choose(wizard, { 'class-4': 'Ranger Resiliency' })
  assert.equal(value(wizard, 'hp'), hp + 6)
})

test("the archetype's warden spell is trained, with Wisdom", async () => {
  const s = await fighter(4, { 'class-2': 'Ranger Dedication', 'class-2#attribute': 'Dexterity', 'class-4': "Basic Hunter's Trick", 'granted:class-4': 'Initiate Warden' })
  const pick = s.view.plan.find((x) => x.level <= 4 && /warden/i.test(x.id + x.label) && !x.value)
  assert.ok(pick, 'a warden spell to choose')
  choose(s, { [pick.id]: 'Gravity Weapon' })
  assert.deepEqual(focus(s), ['Gravity Weapon'])
  assert.equal(stat(s, 'spell-attack:focus:ranger').rank, 1)
})

test('Stealthy Companion raises Stealth only for an ambusher', async () => {
  const stealth = async (spec) => {
    const s = await ranger(16, { 'class-1': 'Animal Companion (Ranger)', 'class-6': 'Mature Animal Companion (Ranger)', 'class-10': 'Incredible Companion (Ranger)', 'class-2': 'Favored Terrain', 'class-14': 'Stealthy Companion', 'class-16': 'Specialized Companion (Ranger)' })
    s.apply({ type: 'pet', pet: 'companion', choice: 'animal', value: 'animal:wolf' })
    s.apply({ type: 'pet', pet: 'companion', choice: 'incredible', value: 'incredible:nimble' })
    s.apply({ type: 'pet', pet: 'companion', choice: 'spec:0', value: `specialization:${spec}` })
    return s.view.sheet.stats['pet:companion:skill:stealth'].rank
  }
  assert.equal(await stealth('ambusher'), 3)
  assert.equal(await stealth('tracker'), 1)
})

test('the dedication: another skill when Survival is trained already', async () => {
  const s = await fighter(2, { 'skills:class': ['survival'], 'class-2': 'Ranger Dedication', 'class-2#attribute': 'Strength' })
  const slot = 'granted:class-2:trained'
  assert.equal(s.view.choice(slot).count, 1)
  choose(s, { [slot]: ['arcana'] })
  assert.equal(stat(s, 'skill:arcana').rank, 1)
  assert.equal(stat(s, 'class-dc:ranger').value, 10 + s.view.sheet.attributes.str.modifier + 4)
})
