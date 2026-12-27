// The Oracle beyond its ladder (Player Core 2 pg. 128-141 and the Oracle archetype, pg. 180): mysteries, revelation spells, the
// repertoire, the curses and Cursebound, the multiclass archetype and the class feats.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, stat, value, HUMAN_FIGHTER } from '../testing.js'
import { character } from '../ladders/ladder.js'

const MYSTERY = 'granted:class:mystery'
const oracle = async (mystery = 'Cosmos', level = 1, choices = {}) => {
  const s = await character({ class: 'Oracle', key: 'cha', choices: { [MYSTERY]: mystery } })
  s.apply({ type: 'setLevel', level })
  return choose(s, choices)
}
const has = (s, id) => s.view.sheet.entries.some((e) => e.entry.id === id)
const casting = (s, key = 'class:oracle') => s.view.casting.find((c) => c.key === key)
const names = (list = []) => list.map((r) => r.name).sort()
const focus = (s) => names(s.view.sheet.focus.spells)
const curse = (s, n) => s.apply({ type: 'conditions', list: n ? [{ id: 'cursebound', value: n }] : [], label: 'x' })
const weak = (s) => s.view.sheet.defences.weaknesses.map((w) => [w.type, w.value])
const resolved = (s) => s.view.conditions()

test('each mystery trains its skill and gives its cursebound feat, curse, revelation spell and granted spells', async () => {
  const s = await oracle('Cosmos')
  assert.equal(stat(s, 'skill:nature').rank, 1)
  assert.ok(has(s, 'feat:oracular-warning') && has(s, 'classFeature:curse-of-the-skys-call'))
  assert.equal(focus(s).length, 1)
  assert.equal(s.view.sheet.focus.pool, 1)
  const c = casting(s)
  assert.equal(c.tradition, 'divine')
  assert.equal(c.cantripSlots, 6)
  assert.equal(c.repSize[1], 4) // three chosen and the mystery's
  assert.equal(c.slots[1], 3)
  assert.equal(c.cantrips.length, 1)
  assert.equal(c.repertoire[1].length, 1)
})

test('the repertoire and slots follow the table, the granted spells on top', async () => {
  const s = await oracle('Flames', 5)
  const c = casting(s)
  assert.deepEqual(c.slots, { 1: 4, 2: 4, 3: 3 })
  assert.deepEqual(c.repSize, { 1: 5, 2: 5, 3: 4 })
  assert.deepEqual(names(c.repertoire[3]), ['Fireball'])
  assert.equal(s.view.choice('spells:class:oracle:5').count, 3)
})

test('Cursebound stops at 2, then 3 with Major Curse and 4 with Extreme Curse, and only an oracle has it', async () => {
  for (const [level, most] of [[1, 2], [11, 3], [17, 4]]) {
    const s = await oracle('Cosmos', level)
    assert.equal(s.view.curseboundMax, most)
    curse(s, 4)
    assert.equal(resolved(s)[0].value, most)
  }
  assert.equal(choose(await open(), HUMAN_FIGHTER).view.curseboundMax, 0)
})

test('Refocus lowers Cursebound by 1 and a night does not', async () => {
  const s = await oracle('Cosmos', 11)
  curse(s, 2)
  s.apply({ type: 'rest', kind: '8h' })
  assert.equal(resolved(s)[0].value, 2)
  s.apply({ type: 'rest', kind: 'refocus' })
  assert.equal(resolved(s)[0].value, 1)
  s.apply({ type: 'rest', kind: 'refocus' })
  assert.deepEqual(resolved(s), [])
})

test('the curses change the numbers they say', async () => {
  const of = async (mystery, level, n, key) => {
    const s = await oracle(mystery, level)
    const before = key ? value(s, key) : 0
    curse(s, n)
    return { s, delta: key ? value(s, key) - before : 0 }
  }
  assert.equal((await of('Ancestors', 1, 2, 'ac')).delta, -2) // clumsy
  assert.equal((await of('Cosmos', 1, 2, 'skill:athletics')).delta, -2) // enfeebled
  assert.equal((await of('Lore', 1, 2, 'perception')).delta, -2)
  assert.equal((await of('Bones', 1, 2, 'save:fortitude')).delta, -1)
  assert.equal((await of('Bones', 17, 4, 'save:fortitude')).delta, -2)
  assert.equal((await of('Tempest', 17, 4, 'speed')).delta, -10)
  assert.equal((await of('Ashes', 17, 4, 'speed')).delta, -10)
  assert.deepEqual(weak((await of('Bones', 1, 1)).s), [['vitality', 2], ['void', 2]])
  assert.deepEqual(weak((await of('Ashes', 11, 3)).s), [['fire', 16]])
  assert.deepEqual(weak((await of('Blight', 11, 3)).s), [['acid', 22], ['poison', 22]])
  assert.deepEqual(weak((await of('Battle', 11, 3)).s), [['spells', 11]])
  const { s } = await of('Flames', 1, 2)
  assert.deepEqual(resolved(s)[0].brings, [{ id: 'persistent', detail: '2 fire' }])
  assert.deepEqual(weak((await of('Ashes', 1, 0)).s), [])
})

test('cursebound lines are marked as the condition\'s', async () => {
  const s = await oracle('Lore')
  curse(s, 1)
  assert.equal(stat(s, 'save:will').condDelta, -1)
  assert.ok(stat(s, 'save:will').lines.some((l) => l.cond === 'cursebound'))
})

test('Lighter Than Air flies while cursebound', async () => {
  const s = await oracle('Cosmos', 17, { 'class-8': 'feat:water-walker', 'class-14': 'feat:lighter-than-air' })
  assert.equal(stat(s, 'speed:fly'), undefined)
  curse(s, 1)
  assert.equal(value(s, 'speed:fly'), 25)
  curse(s, 3)
  assert.equal(value(s, 'speed:fly'), 35 - 0)
})

test('revelation feats give the mystery\'s spells', async () => {
  const s = await oracle('Life', 12, { 'class-6': 'feat:advanced-revelation', 'class-12': 'feat:greater-revelation' })
  assert.deepEqual(focus(s), ['Delay Affliction', 'Life Link', 'Life-Giving Form'])
  assert.equal(s.view.sheet.focus.pool, 3)
})

test('Domain Acumen and Fluency offer the mystery\'s domains', async () => {
  const s = await oracle('Cosmos', 12, { 'class-2': 'feat:domain-acumen' })
  const slot = s.view.plan.find((x) => x.id.startsWith('class-2#'))
  assert.deepEqual(s.view.choice(slot.id).options.map((o) => o.id).sort(), ['darkness', 'moon', 'nothingness', 'star'])
  choose(s, { [slot.id]: 'moon', 'class-12': 'feat:domain-fluency' })
  const next = s.view.plan.find((x) => x.id.startsWith('class-12#'))
  assert.deepEqual(s.view.choice(next.id).options.map((o) => o.id), ['moon'])
  choose(s, { [next.id]: 'moon' })
  assert.equal(focus(s).length, 3)
})

test('Diverse Mystery takes a revelation spell of another mystery', async () => {
  const s = await oracle('Cosmos', 16, { 'class-6': 'feat:advanced-revelation', 'class-16': 'feat:diverse-mystery' })
  const slot = s.view.plan.find((x) => x.id.startsWith('class-16#'))
  choose(s, { [slot.id]: 'brain-drain' })
  assert.ok(focus(s).includes('Brain Drain'))
})

test('Divine Access adds a deity\'s spells to the repertoire', async () => {
  const s = await oracle('Cosmos', 11)
  const before = casting(s).repSize
  const slot = s.view.plan.find((x) => x.id.includes('divine-access'))
  const option = s.view.choice(slot.id).options.find((o) => o.name === 'Desna')
  assert.notEqual(s.view.choice(slot.id).options.find((o) => o.name === 'Abadar').status, 'ok') // no domain of the mystery
  choose(s, { [slot.id]: option.id })
  const added = () => Object.values(casting(s).repSize).reduce((a, b) => a + b, 0) - Object.values(before).reduce((a, b) => a + b, 0)
  assert.equal(added(), 3)
  s.apply({ type: 'setLevel', level: 13 })
  assert.equal(added(), 3 + 4) // and the table's four new spells
})

test('Oracular Clarity and Providence give 10th-rank slots, Gifted Power one for granted spells', async () => {
  const s = await oracle('Flames', 20, { 'class-6': 'feat:gifted-power', 'class-20': 'feat:oracular-providence', 'class-18': 'feat:divine-effusion' })
  const c = casting(s)
  assert.equal(c.slots[10], 2)
  assert.equal(c.repSize[10], 2)
  assert.deepEqual(c.uses.map((u) => [u.name, u.rank ?? null, u.max]), [['Gifted Power', 9, 1], ['Divine Effusion', null, 2]])
})

test('Mysterious Repertoire forgives one spell off the divine list', async () => {
  const off = (s) => casting(s).issues.filter((i) => /not on the divine list/.test(i))
  const s = await oracle('Cosmos', 14)
  s.apply({ type: 'learnSpell', source: 'class:oracle', rank: 1, spell: 'spell:force-barrage' })
  assert.equal(off(s).length, 1)
  choose(s, { 'class-14': 'feat:mysterious-repertoire' })
  assert.equal(off(s).length, 0)
})

test('the class feats\' prerequisites are checked', async () => {
  const bar = (s, slot, name) => s.view.choice(slot).options.find((o) => o.name === name)
  const s = await oracle('Cosmos', 10)
  assert.equal(bar(s, 'class-10', 'Trial by Skyfire').status, 'ok')
  assert.notEqual(bar(s, 'class-10', 'The Dead Walk').status, 'ok')
  assert.notEqual(bar(s, 'class-10', 'Waters of Creation').status, 'ok')
})

test('a fighter takes the oracle archetype', async () => {
  const s = choose(await open(), { ...HUMAN_FIGHTER, 'boosts-1': { ancestry: ['str', 'cha'], background: ['con'], backgroundFree: ['dex'], class: ['str'], free: ['str', 'dex', 'con', 'cha'] } })
  s.apply({ type: 'setLevel', level: 20 })
  choose(s, { 'class-2': 'feat:oracle-dedication' })
  choose(s, { 'granted:class-2': 'classFeature:bones' })
  choose(s, { 'class-4': 'feat:basic-oracle-spellcasting', 'class-6': 'feat:first-revelation', 'class-8': 'feat:mysterious-breadth' })
  assert.equal(stat(s, 'skill:religion').rank >= 1, true)
  assert.equal(stat(s, 'skill:medicine').rank >= 1, true)
  assert.ok(has(s, 'classFeature:curse-of-the-living-death') && !has(s, 'feat:nudge-the-scales'))
  assert.equal(s.view.curseboundMax, 2)
  assert.deepEqual(focus(s), ['Soul Siphon'])
  const c = casting(s, 'archetype:oracle')
  assert.equal(c.cantripSlots, 2)
  assert.equal(c.tradition, 'divine')
  curse(s, 2)
  assert.deepEqual(weak(s), [['vitality', 2], ['void', 2]])
})

test('Advanced Mysteries gives an oracle feat, at half the character’s level (#765)', async () => {
  const s = choose(await open(), HUMAN_FIGHTER)
  s.apply({ type: 'setLevel', level: 12 })
  choose(s, { 'class-2': 'feat:oracle-dedication' })
  choose(s, { 'granted:class-2': 'classFeature:bones', 'class-6': 'feat:advanced-mysteries' })
  const slot = s.view.plan.find((x) => x.grantedBy === 'class-6' && x.kind === 'feat')
  assert.ok(slot, 'Advanced Mysteries opens a feat slot')
  assert.equal(s.view.choice(slot.id).options.find((o) => o.id === 'feat:divine-aegis').status, 'ok')
})
