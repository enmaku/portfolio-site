// Spellcasting archetypes (#740). Expected numbers are Player Core's "Spellcasting Archetypes" (from pg. 215) and the
// wizard's and sorcerer's dedication, spellcasting and breadth feats.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, value, ids, status, HUMAN_FIGHTER } from './testing.js'

const WIZ = 'archetype:wizard'
const SORC = 'archetype:sorcerer'
const SCHOLAR = { ...HUMAN_FIGHTER, 'boosts-1': { ancestry: ['int', 'cha'], background: ['con'], backgroundFree: ['int'], class: ['str'], free: ['str', 'int', 'con', 'cha'] } }

async function fighter(picks, level = 20) {
  const s = choose(await open(), SCHOLAR)
  s.apply({ type: 'setLevel', level })
  for (const [slot, id] of Object.entries(picks)) s.apply({ type: 'choose', slot, value: `feat:${id}` })
  return s
}
const source = (s, key) => s.view.casting.find((c) => c.key === key)
const at = (s, level, key) => { s.apply({ type: 'setLevel', level }); const c = source(s, key); return c.ranks.map((r) => `${r}:${c.slots[r]}`).join(' ') }
const WIZARD = { 'class-2': 'wizard-dedication', 'class-4': 'basic-wizard-spellcasting', 'class-12': 'expert-wizard-spellcasting', 'class-18': 'master-wizard-spellcasting' }
const SORCERER = { 'class-2': 'sorcerer-dedication', 'class-4': 'basic-sorcerer-spellcasting', 'class-12': 'expert-sorcerer-spellcasting', 'class-18': 'master-sorcerer-spellcasting' }
const spellsSlot = (key, level) => `spells:${key}:${level}`
const imperial = (s) => s.apply({ type: 'choose', slot: 'granted:class-2', value: 'classFeature:bloodline-imperial' })
const names = (list = []) => list.map((x) => x.name)

test('the benefits give one slot a rank at the published levels', async () => {
  const s = await fighter(WIZARD)
  assert.equal(at(s, 2, WIZ), '')
  assert.equal(source(s, WIZ).cantripSlots, 2)
  const expected = { 4: '1', 6: '12', 8: '123', 11: '123', 12: '1234', 14: '12345', 16: '123456', 18: '1234567', 19: '1234567', 20: '12345678' }
  for (const [level, ranks] of Object.entries(expected)) assert.equal(at(s, Number(level), WIZ), [...ranks].map((r) => `${r}:1`).join(' '), `level ${level}`)
})

test('a benefit taken late brings every rank its level has reached', async () => {
  const s = await fighter({ 'class-2': 'wizard-dedication', 'class-10': 'basic-wizard-spellcasting' })
  assert.equal(at(s, 8, WIZ), '')
  assert.equal(at(s, 10, WIZ), '1:1 2:1 3:1')
})

test('the breadth feat adds a slot at each rank but the two highest', async () => {
  const s = await fighter({ ...WIZARD, 'class-8': 'arcane-breadth' })
  assert.equal(at(s, 8, WIZ), '1:2 2:1 3:1')
  assert.equal(at(s, 20, WIZ), '1:2 2:2 3:2 4:2 5:2 6:2 7:1 8:1')
})

test('proficiency is the archetype’s own: trained, expert, then master', async () => {
  const s = await fighter(WIZARD)
  for (const [level, rank] of [[2, 1], [11, 1], [12, 2], [17, 2], [18, 3]]) {
    s.apply({ type: 'setLevel', level })
    const int = s.view.sheet.attributes.int.modifier
    assert.equal(value(s, `spell-attack:${WIZ}`), int + level + 2 * rank, `level ${level}`)
    assert.equal(value(s, `spell-dc:${WIZ}`), 10 + int + level + 2 * rank, `level ${level}`)
  }
})

test('a wizard dedication keeps a spellbook and prepares from it', async () => {
  const s = await fighter(WIZARD)
  const read = (level) => { const w = s.view.choice(spellsSlot(WIZ, level)); return w && [w.cantrips, w.spells, w.cap] }
  assert.deepEqual([read(2), read(4), read(6), read(8), read(12), read(20)], [[4, 0, 0], [0, 2, 1], [0, 2, 2], [0, 2, 3], [0, 2, 4], [0, 2, 8]])
  assert.equal(s.view.slot(spellsSlot(WIZ, 10)), null)
  assert.equal(s.view.slot(spellsSlot(WIZ, 4)).label, 'Wizard Dedication spellbook: new spells')
  const order = ids(s, 2)
  assert.ok(order.indexOf(spellsSlot(WIZ, 2)) > order.indexOf('class-2'), order)
  s.apply({ type: 'choose', slot: spellsSlot(WIZ, 4), value: ['spell:grease', 'spell:sure-strike'] })
  s.apply({ type: 'prepare', source: WIZ, rank: 1, spell: 'spell:grease' })
  s.apply({ type: 'useSlots', source: WIZ, rank: 1, used: 1 })
  s.apply({ type: 'setLevel', level: 4 })
  const c = source(s, WIZ)
  assert.deepEqual([c.type, c.tradition, c.ability, names(c.spellbook), names(c.prepared[1]), c.used], ['prepared', 'arcane', 'int', ['Grease', 'Sure Strike'], ['Grease'], { 1: 1 }])
})

test('the archetype’s slots and spells never mix with the class’s', async () => {
  const s = choose(await open(), { ancestry: 'Human', heritage: 'Versatile Human', background: 'Scholar', class: 'Sorcerer', 'granted:class:bloodline': 'classFeature:bloodline-imperial' })
  s.apply({ type: 'setLevel', level: 8 })
  for (const [slot, id] of [['class-2', 'wizard-dedication'], ['class-4', 'basic-wizard-spellcasting']]) s.apply({ type: 'choose', slot, value: `feat:${id}` })
  assert.deepEqual(s.view.casting.map((c) => [c.key, c.kind]), [['class:sorcerer', 'class'], [WIZ, 'archetype']])
  const own = () => source(s, 'class:sorcerer')
  const before = own().slots
  s.apply({ type: 'setModifier', stat: `spell-slots:${WIZ}:1`, amount: 1 })
  s.apply({ type: 'useSlots', source: WIZ, rank: 1, used: 2 })
  s.apply({ type: 'learnSpell', source: WIZ, spell: 'spell:grease' })
  assert.deepEqual([own().slots, own().used, own().repertoire[1].some((r) => r.name === 'Grease')], [before, {}, false])
  assert.deepEqual([source(s, WIZ).slots[1], source(s, WIZ).used], [2, { 1: 2 }])
})

test('a sorcerer dedication takes its bloodline’s tradition and a repertoire of its own', async () => {
  const s = await fighter(SORCERER)
  imperial(s)
  const read = (level) => { const w = s.view.choice(spellsSlot(SORC, level)); return w && [w.cantrips, w.spells, w.cap] }
  assert.deepEqual([read(2), read(4), read(6), read(20)], [[2, 0, 0], [0, 1, 1], [0, 1, 2], [0, 1, 8]])
  s.apply({ type: 'choose', slot: spellsSlot(SORC, 2), value: ['spell:shield', 'spell:light'] })
  s.apply({ type: 'choose', slot: spellsSlot(SORC, 4), value: ['spell:force-barrage'] })
  s.apply({ type: 'choose', slot: spellsSlot(SORC, 6), value: ['spell:grease'] })
  s.apply({ type: 'setLevel', level: 6 })
  const c = source(s, SORC)
  assert.deepEqual([c.type, c.tradition, c.ability, c.cantripSlots, names(c.cantrips), c.repSize], ['spontaneous', 'arcane', 'cha', 2, ['Shield', 'Light'], { 1: 1, 2: 1 }])
  // Nothing comes by itself, a bloodline spell included, and a lower spell learned at a new rank is heightened.
  assert.deepEqual([names(c.repertoire[1]), c.repertoire[2].map((r) => [r.name, r.rank])], [['Force Barrage'], [['Grease', 2]]])
  assert.deepEqual(c.issues, [])
})

test('several ranks gained at once are learned each at its own', async () => {
  const s = await fighter({ 'class-2': 'sorcerer-dedication', 'class-8': 'basic-sorcerer-spellcasting' }, 8)
  imperial(s)
  const w = s.view.choice(spellsSlot(SORC, 8))
  assert.deepEqual([w.spells, w.cap, w.mixed], [3, 3, true])
  s.apply({ type: 'choose', slot: spellsSlot(SORC, 8), value: ['spell:force-barrage', 'spell:dispel-magic', 'spell:haste'] })
  assert.deepEqual(Object.entries(source(s, SORC).repertoire).map(([r, l]) => [r, names(l)]), [['1', ['Force Barrage']], ['2', ['Dispel Magic']], ['3', ['Haste']]])
})

test('bloodline breadth widens the repertoire with the slots', async () => {
  const s = await fighter({ ...SORCERER, 'class-8': 'bloodline-breadth' }, 8)
  assert.deepEqual([source(s, SORC).repSize, source(s, SORC).slots], [{ 1: 2, 2: 1, 3: 1 }, { 1: 2, 2: 1, 3: 1 }])
})

test('one signature spell from 6th, one more with expert and one with master', async () => {
  const s = await fighter(SORCERER)
  imperial(s)
  const signing = (level) => { s.apply({ type: 'setLevel', level }); return source(s, SORC).signing?.total ?? 0 }
  assert.deepEqual([signing(4), signing(6), signing(12), signing(18)], [0, 1, 2, 3])
  s.apply({ type: 'setLevel', level: 6 })
  for (const [rank, spell] of [[1, 'spell:force-barrage'], [2, 'spell:dispel-magic']]) s.apply({ type: 'learnSpell', source: SORC, rank, spell })
  s.apply({ type: 'setSignature', source: SORC, rank: 1, spell: 'spell:force-barrage', on: true })
  s.apply({ type: 'setSignature', source: SORC, rank: 2, spell: 'spell:dispel-magic', on: true })
  assert.deepEqual(source(s, SORC).signature, { 2: ['spell:dispel-magic'] })
})

const option = (s, slot, id) => s.view.choice(slot).options.find((o) => o.id === `feat:${id}`)

test('a second dedication waits for two other feats of the first', async () => {
  const s = await fighter({ 'class-2': 'wizard-dedication' })
  const first = option(s, 'class-4', 'sorcerer-dedication')
  assert.equal(first.status, 'unmet')
  assert.match(first.why, /Finish Wizard Dedication first: 0 of 2/)
  s.apply({ type: 'choose', slot: 'class-4', value: 'feat:basic-wizard-spellcasting' })
  s.apply({ type: 'choose', slot: 'class-6', value: 'feat:sorcerer-dedication' })
  assert.equal(status(s, 'class-6'), 'unmet')
  s.apply({ type: 'choose', slot: 'class-8', value: 'feat:arcane-breadth' })
  assert.equal(status(s, 'class-6'), 'unmet')
  assert.equal(option(s, 'class-10', 'sorcerer-dedication').checks.filter((c) => c.ok === false && /Finish/.test(c.text)).length, 0)
})

test('the earlier of two dedications at one level is not the one flagged', async () => {
  const s = choose(await open(), SCHOLAR)
  s.apply({ type: 'setVariant', key: 'freeArchetype', on: true })
  s.apply({ type: 'setLevel', level: 2 })
  choose(s, { 'class-2': 'feat:wizard-dedication', 'archetype-2': 'feat:sorcerer-dedication' })
  const flagged = (id) => s.view.slot(id).problems.some((p) => /^Finish/.test(p.text))
  assert.deepEqual([flagged('class-2'), flagged('archetype-2')], [false, true])
})

test('a class’s own multiclass dedication is closed to it', async () => {
  const s = choose(await open(), HUMAN_FIGHTER)
  s.apply({ type: 'setLevel', level: 2 })
  assert.match(option(s, 'class-2', 'fighter-dedication').why, /already a Fighter/)
})

test('Multitalented gives a dedication although the first is unfinished', async () => {
  const s = choose(await open(), SCHOLAR)
  s.apply({ type: 'setLevel', level: 9 })
  choose(s, { 'class-2': 'feat:wizard-dedication', 'ancestry-9': 'feat:multitalented' })
  assert.equal(option(s, 'granted:ancestry-9', 'sorcerer-dedication').checks.filter((c) => /Finish/.test(c.text)).length, 0)
})

test('the dedication’s bloodline gives no focus spell of its own', async () => {
  const s = await fighter({ 'class-2': 'sorcerer-dedication' }, 4)
  imperial(s)
  assert.deepEqual(s.view.sheet.focus.spells, [])
})

// Player Core 2, Eldritch Archer: a spontaneous Charisma caster of a tradition chosen at the dedication (#765).
const ARCHER = 'archetype:eldritch-archer'

test('the Eldritch Archer picks its tradition, and casts from it once Basic is had', async () => {
  const s = await fighter({ 'class-6': 'eldritch-archer-dedication' })
  assert.equal(source(s, ARCHER).tradition, null)
  const ask = s.view.plan.find((p) => p.id === 'class-6#tradition')
  assert.equal(ask.status, 'todo')
  assert.deepEqual(s.view.choice('class-6#tradition').options.map((o) => o.id), ['arcane', 'divine', 'occult', 'primal'])
  assert.equal(at(s, 7, ARCHER), '')
  s.apply({ type: 'choose', slot: 'class-6#tradition', value: 'occult' })
  assert.equal(source(s, ARCHER).tradition, 'occult')
  s.apply({ type: 'choose', slot: 'class-8', value: 'feat:basic-eldritch-archer-spellcasting' })
  assert.equal(at(s, 8, ARCHER), '1:1 2:1 3:1')
  assert.equal(source(s, ARCHER).cantripSlots, 1)
  assert.equal(s.view.slot(`spells:${ARCHER}:8`).label, 'Eldritch Archer Dedication repertoire: new spells')
})

test('a spell off the chosen tradition is flagged on the Eldritch Archer’s source', async () => {
  const s = await fighter({ 'class-6': 'eldritch-archer-dedication', 'class-8': 'basic-eldritch-archer-spellcasting' })
  s.apply({ type: 'choose', slot: 'class-6#tradition', value: 'occult' })
  s.apply({ type: 'choose', slot: spellsSlot(ARCHER, 8), value: ['spell:fireball'] })
  assert.ok(source(s, ARCHER).issues.includes('Fireball is not on the occult list'), source(s, ARCHER).issues)
})
