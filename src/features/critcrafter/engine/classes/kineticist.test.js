// The Kineticist beyond its ladder (Rage of Elements, Kineticist): gates, thresholds and junctions, impulses and Elemental Blast,
// the multiclass archetype and the class feats' prerequisites.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, stat, status } from '../testing.js'
import { character } from '../ladders/ladder.js'
import { prerequisiteOf } from '../prerequisites/parse.js'

const GATE = 'granted:class:kinetic-gate'
const FIRST = 'class:gates-threshold'
const SECOND = 'class:second-gates-threshold'
const junction = (threshold) => `granted:${threshold}:gate-junction`

async function kineticist(elements = ['Fire'], level = 1, choices = {}) {
  const s = await character({ class: 'Kineticist', key: 'con', choices: { 'class:kinetic-gate#kineticGate': elements.length > 1 ? 'dual-gate' : 'single-gate' } })
  s.apply({ type: 'setLevel', level })
  choose(s, { [`${GATE}:elementOne`]: `${elements[0]} Gate`, ...(elements[1] ? { [`${GATE}:elementTwo`]: `${elements[1]} Gate` } : {}), ...choices })
  return s
}
async function fighter(level, choices = {}) {
  const s = await character({ class: 'Fighter', key: 'str', choices: { 'class#fighterSkill': 'Acrobatics' } })
  s.apply({ type: 'setLevel', level })
  return choose(s, choices)
}
const has = (s, id) => s.view.sheet.entries.some((e) => e.entry.id === id)
const offered = (s, slot) => s.view.choice(slot).options.filter((o) => !['unmet', 'other', 'high', 'taken', 'illegal'].includes(o.status)).map((o) => o.name)
const option = (s, slot, name) => s.view.choice(slot).options.find((o) => o.name === name)
const strike = (s, element, side) => s.view.sheet.strikes.find((x) => x.uid === `unarmed:blast-${element}-${side}`)
const moment = (s, key) => (stat(s, key).situational || []).map((m) => [m.label, m.value])

test('a single gate gives two impulses of its element, a dual gate one of each', async () => {
  const single = await kineticist(['Metal'])
  for (const n of ['One', 'Two']) assert.ok(offered(single, `granted:${GATE}:elementOne:impulse${n}`).includes('Metal Carapace'))
  const dual = await kineticist(['Fire', 'Water'])
  assert.ok(offered(dual, `granted:${GATE}:elementTwo:impulseOne`).includes('Tidal Hands'))
  assert.equal(dual.view.choice(`granted:${GATE}:elementOne:impulseTwo`), null)
})

// #862: every gate's choice is called "Impulse one" by its flag, so a dual gate's two rows read alike.
test('a gate names its impulses with its element, and a dual gate’s rows read apart', async () => {
  const impulses = (s) => s.view.plan.filter((p) => /:impulse(One|Two)$/.test(p.id)).map((p) => p.label)
  const dual = await kineticist(['Air', 'Earth'])
  assert.deepEqual(impulses(dual), ['Impulse one (Air)', 'Impulse one (Earth)'])
  const single = await kineticist(['Air'])
  assert.deepEqual(impulses(single), ['Impulse one (Air)', 'Impulse two (Air)'])
})

test("an impulse needs its elements among the character's own", async () => {
  const s = await kineticist(['Fire', 'Earth'], 6)
  assert.equal(option(s, 'class-4', 'Lava Leap').status, 'ok') // fire and earth
  assert.equal(option(s, 'class-4', 'Tumbling Lumber').status, 'unmet')
  assert.equal(option(s, 'class-6', 'Steam Knight').status, 'unmet') // fire and water
})

test('a threshold expands the portal: an impulse, composite ones included, and a gate junction', async () => {
  const s = await kineticist(['Fire', 'Water'], 9, { [`${FIRST}#gatesThreshold`]: 'expand', [`${SECOND}#threshold`]: 'expand' })
  assert.deepEqual(s.view.choice(`${FIRST}#element`).options.map((o) => o.name), ['Fire', 'Water'])
  assert.ok(offered(s, `granted:${SECOND}:impulseExpand`).includes('Steam Knight'))
  assert.equal(s.view.choice(`${junction(FIRST)}#junction`).options.length, 5)
  choose(s, { [`${FIRST}#element`]: 'fire', [`${junction(FIRST)}#junction`]: 'resistance', [`${SECOND}#element`]: 'fire' })
  assert.equal(status(s, `${junction(FIRST)}#junction`), 'ok')
  assert.equal(option(s, `${junction(SECOND)}#junction`, 'Elemental resistance').why, 'Not open to this character') // once per element
})

test('a threshold forks the path: a new element, its impulse, and no element twice', async () => {
  const s = await kineticist(['Fire'], 13, { [`${FIRST}#gatesThreshold`]: 'fork' })
  assert.equal(option(s, `granted:${FIRST}:elementFork`, 'Fire Gate').why, 'Already one of your kinetic elements')
  choose(s, { [`granted:${FIRST}:elementFork`]: 'Air Gate', [`${SECOND}#threshold`]: 'expand' })
  assert.ok(offered(s, `granted:granted:${FIRST}:elementFork:impulseOne`).includes('Lightning Dash'))
  assert.ok(offered(s, `granted:${SECOND}:impulseExpand`).includes('Ash Strider'))
  assert.ok(strike(s, 'air', 'ranged'))
  assert.deepEqual(s.view.sheet.situational, [])
  s.apply({ type: 'setLevel', level: 4 })
  assert.equal(strike(s, 'air', 'ranged'), undefined)
})

test('a skill junction trains its skill and gives its feat from its own level, and another skill if already trained', async () => {
  const s = await kineticist(['Fire'], 5, { 'skills:class': ['arcana', 'society', 'medicine', 'stealth'], [`${FIRST}#gatesThreshold`]: 'expand', [`${FIRST}#element`]: 'fire', [`${junction(FIRST)}#junction`]: 'skill' })
  assert.ok(has(s, 'feat:intimidating-glare'))
  assert.equal(stat(s, 'skill:intimidation').rank, 1)
  assert.equal(s.view.choice(`${junction(FIRST)}#fireSkill`), null)
  s.apply({ type: 'setLevel', level: 4 })
  assert.equal(stat(s, 'skill:intimidation').rank, 0)

  const t = await kineticist(['Fire'], 5, { 'skills:class': ['intimidation', 'society', 'medicine', 'stealth'], [`${FIRST}#gatesThreshold`]: 'expand', [`${FIRST}#element`]: 'fire', [`${junction(FIRST)}#junction`]: 'skill' })
  choose(t, { [`${junction(FIRST)}#fireSkill`]: 'thievery' })
  assert.equal(stat(t, 'skill:thievery').rank, 1)
  assert.equal(status(t, `${junction(FIRST)}#fireSkill`), 'ok')
})

test('Elemental Blast: impulse attack, a die every four levels, Str in melee, Con with two actions', async () => {
  for (const [level, dice, attack] of [[1, 1, 7], [5, 2, 11], [12, 3, 21], [17, 5, 28]]) {
    const s = await kineticist(['Fire', 'Earth'], level)
    const [melee, ranged] = ['melee', 'ranged'].map((side) => strike(s, 'earth', side))
    assert.equal(stat(s, melee.attack).value, stat(s, 'statistic:impulse').value, `level ${level}`)
    assert.equal(stat(s, ranged.attack).value, attack, `level ${level}`)
    assert.match(ranged.text, new RegExp(`^${dice}d8 bludgeoning or piercing$`), `level ${level}`)
    assert.match(strike(s, 'fire', 'melee').text, new RegExp(`^${dice}d6\\+\\d fire$`), `level ${level}`)
    assert.deepEqual(moment(s, ranged.damage).filter(([l]) => /Two-action/.test(l)), [['Two-action Elemental Blast', stat(s, 'statistic:impulse').lines.find((l) => l.type === 'ability').value]])
  }
})

test('the impulse DC is the class DC', async () => {
  const s = await kineticist(['Fire'], 7)
  assert.equal(stat(s, 'statistic:impulse').dc, stat(s, 'class-dc').value)
})

test('Versatile Blasts adds a damage type, and critical blast junctions show on the blast', async () => {
  const s = await kineticist(['Fire'], 5, { 'class-2': 'Weapon Infusion', 'class-4': 'Versatile Blasts', [`${FIRST}#gatesThreshold`]: 'expand', [`${FIRST}#element`]: 'fire', [`${junction(FIRST)}#junction`]: 'critical' })
  assert.match(strike(s, 'fire', 'ranged').text, /fire or cold$/)
  assert.ok(moment(s, strike(s, 'fire', 'ranged').damage).some(([l]) => /1d6 fire on a critical hit/.test(l)))
})

test('the dedication gives a gate, a blast of one die and the class DC, and another skill if trained in Nature', async () => {
  const s = await fighter(18, { 'skills:class': ['nature'], 'class-2': 'Kineticist Dedication', 'granted:class-2': 'Metal Gate' })
  assert.ok(has(s, 'action:elemental-blast') && has(s, 'action:channel-elements'))
  assert.ok(!has(s, 'action:base-kinesis'))
  assert.equal(s.view.choice('granted:granted:class-2:impulseOne'), null)
  choose(s, { 'class-2#otherSkill': 'arcana' })
  assert.equal(stat(s, 'skill:arcana').rank, 1)
  assert.match(strike(s, 'metal', 'ranged').text, /^1d8 /)
  assert.equal(stat(s, 'class-dc:kineticist').rank, 1)

  const u = await fighter(2, { 'class-2': 'Kineticist Dedication', 'granted:class-2': 'Metal Gate' })
  assert.equal(u.view.choice('class-2#otherSkill'), null)
  assert.equal(stat(u, 'skill:nature').rank, 1)
})

test("the archetype's feats: Through the Gate, Advanced Element Control, Base Kinesis, Expert Kinetic Control, Improved Elemental Blast", async () => {
  const s = await fighter(18, { 'class-2': 'Kineticist Dedication', 'granted:class-2': 'Metal Gate', 'class-4': 'Through the Gate' })
  assert.ok(offered(s, 'granted:class-4').includes('Metal Carapace'))
  assert.ok(!offered(s, 'granted:class-4').includes('Tidal Hands'))
  choose(s, { 'granted:class-4': 'Metal Carapace', 'class-6': 'Advanced Element Control' })
  const control = s.view.plan.find((p) => p.id === 'granted:class-6:feat')
  assert.ok(offered(s, control.id).includes('Shard Strike'))
  assert.equal(option(s, control.id, 'Chain Infusion').status, 'high')
  choose(s, { 'class-8': 'Improved Elemental Blast', 'class-10': 'Base Kinesis', 'class-12': 'Expert Kinetic Control' })
  assert.ok(has(s, 'action:base-kinesis'))
  assert.equal(stat(s, 'class-dc:kineticist').rank, 2)
  assert.match(strike(s, 'metal', 'ranged').text, /^2d8 /)
  choose(s, { 'class-14': 'Improved Elemental Blast', 'class-18': 'Improved Elemental Blast' })
  assert.match(strike(s, 'metal', 'ranged').text, /^4d8 /)
  for (const slot of ['class-4', 'class-6', 'class-8', 'class-10', 'class-12', 'class-14', 'class-18']) assert.equal(status(s, slot), 'ok', slot)
})

test('Elemental Overlap needs one element, and gives a lower level composite impulse with it', async () => {
  const s = await kineticist(['Earth'], 8, { 'class-8': 'Elemental Overlap' })
  assert.equal(status(s, 'class-8'), 'ok')
  choose(s, { 'granted:class-8': 'Lava Leap' })
  assert.equal(status(s, 'granted:class-8'), 'ok')
  const dual = await kineticist(['Earth', 'Fire'], 8)
  assert.equal(option(dual, 'class-8', 'Elemental Overlap').status, 'unmet')
})

// The two that aren't read are shown as not checked: whether there is a familiar, and what a stance affects.
test("every kineticist feat's prerequisites are read, or marked as not checked", async () => {
  const { book } = (await open()).view
  const unread = book.list('feat').filter((e) => e.system.traits?.value?.includes('kineticist') || e.system.prerequisites?.value?.some((p) => /Kinetic|Through the Gate/.test(p.value)))
    .flatMap((e) => (e.system.prerequisites?.value || []).filter((p) => JSON.stringify(prerequisiteOf(book, p.value)).includes('unread:')).map((p) => `${e.name}: ${p.value}`))
  assert.deepEqual(unread, ['Fearsome Familiar: a familiar', 'Imperious Aura: one or more stance impulses that affect your kinetic aura'])
  const s = await kineticist(['Fire'], 16)
  assert.equal(option(s, 'class-16', 'Imperious Aura').status, 'unchecked')
  assert.equal(option(s, 'class-6', 'Counter Element').status, 'ok')
  assert.equal(option(s, 'class-6', 'Two-Element Infusion').status, 'unmet')
})
