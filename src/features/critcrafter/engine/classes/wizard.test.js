// The Wizard beyond its ladder (Player Core pg. 192-200, the Wizard archetype, and the schools of other books): spells a day,
// schools and their curriculum and focus spells, arcane theses, class feats, the multiclass archetype and prerequisites.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, value, stat, status } from '../testing.js'
import { character } from '../ladders/ladder.js'
import { prerequisiteOf } from '../prerequisites/parse.js'

const SCHOOL = 'classFeature:school-of-battle-magic'
const wizard = async (level = 1, { school = SCHOOL, thesis = 'Spell Blending', choices = {} } = {}) => {
  const s = await character({ class: 'Wizard', key: 'int' })
  const slot = (re) => s.view.plan.find((x) => re.test(x.label))?.id
  choose(s, { [slot(/arcane school/i)]: school, [slot(/thesis/i)]: thesis })
  s.apply({ type: 'setLevel', level })
  choose(s, choices)
  return s
}
const caster = (s, key = 'class:wizard') => s.view.casting.find((c) => c.key === key)
const has = (s, id) => s.view.sheet.entries.some((e) => e.entry.id === id)
const option = (s, slot, name) => s.view.choice(slot).options.find((o) => o.name === name)
const focus = (s) => s.view.sheet.focus.spells.map((x) => x.spell)
const learn = (s, slot, names) => s.apply({ type: 'choose', slot, value: names.map((n) => s.view.choice(slot).options.find((o) => o.name === n)?.id || assert.fail(n)) })

test('spells a day match the table at levels 1, 5, 10, 15, 19 and 20, with a curriculum slot to rank 9', async () => {
  const table = { 1: [2], 5: [3, 3, 2], 10: [3, 3, 3, 3, 3], 15: [3, 3, 3, 3, 3, 3, 3, 2], 19: [3, 3, 3, 3, 3, 3, 3, 3, 3, 1], 20: [3, 3, 3, 3, 3, 3, 3, 3, 3, 1] }
  for (const [level, slots] of Object.entries(table)) {
    const s = await wizard(Number(level))
    assert.deepEqual(Object.values(caster(s).slots), slots.map((n, i) => n + (i < 9 ? 1 : 0)), `level ${level}`)
    assert.equal(caster(s).cantripSlots, 6)
  }
})

test('every school can be chosen and gives its focus spell and a curriculum; Unified has a feat instead of one', async () => {
  const s = await wizard()
  const slot = s.view.plan.find((x) => /arcane school/i.test(x.label)).id
  const schools = s.view.choice(slot).options.map((o) => o.id)
  assert.equal(schools.length, 19)
  assert.ok(schools.includes('classFeature:school-of-breathtaking-influence'))
  for (const school of schools) {
    const w = await wizard(8, { school, choices: { 'class-8': 'Advanced School Spell' } })
    assert.equal(focus(w).length, 2, school)
    assert.equal(status(w, 'class-8'), 'ok', school)
    assert.equal(caster(w).table.curriculum[1] || 0, school.endsWith('unified-magical-theory') ? 0 : 1, school)
  }
})

test("Rooted Wisdom's branch adds its spells to the curriculum", async () => {
  const s = await wizard(1, { school: 'classFeature:school-of-rooted-wisdom' })
  const branch = s.view.plan.find((x) => s.view.choice(x.id)?.options?.some((o) => o.id === 'classFeature:uzunjati'))
  choose(s, { [branch.id]: 'classFeature:uzunjati' })
  const names = caster(s).curriculum.map((id) => s.view.book.get(id).name)
  for (const name of ['Alarm', 'Mindlink', 'Ventriloquism', 'Daze', 'Detect Magic']) assert.ok(names.includes(name), name)
})

test('Experimental Spellshaping: a 1st-level spellshape feat, and a daily one from 4th of half the level', async () => {
  const s = await wizard(3, { thesis: 'Experimental Spellshaping' })
  assert.equal(s.view.plan.filter((x) => x.label === 'Daily spellshape feat').length, 0)
  s.apply({ type: 'setLevel', level: 4 })
  const slot = s.view.plan.find((x) => x.label === 'Daily spellshape feat')
  const fits = s.view.choice(slot.id).options.filter((o) => o.status === 'ok').map((o) => o.name)
  assert.ok(fits.includes('Widen Spell') && fits.includes('Conceal Spell'))
  assert.ok(!fits.includes('Cantrip Expansion'))
})

test('Improved Familiar Attunement: a familiar with more abilities at 6th, 12th and 18th', async () => {
  for (const [level, extra] of [[1, 1], [6, 2], [12, 3], [18, 4]]) {
    const s = await wizard(level, { thesis: 'Improved Familiar Attunement' })
    assert.ok(has(s, 'feat:familiar'))
    // Two abilities of its own (Player Core, "Familiar"), and the thesis's.
    assert.equal(s.view.sheet.familiarAbilities, 2 + extra, `level ${level}`)
  }
})

test('Staff Nexus: a makeshift staff with a cantrip and a rank 1 spell of the book, charged by expending spells', async () => {
  const s = await wizard(1, { thesis: 'Staff Nexus' })
  learn(s, 'spells:class:wizard:1', ['Shield', 'Force Barrage'])
  const slot = 'staff:class:wizard'
  assert.deepEqual(s.view.choice(slot).options.map((o) => o.name).sort(), ['Force Barrage', 'Shield'])
  learn(s, slot, ['Shield', 'Force Barrage'])
  assert.equal(status(s, slot), 'ok')
  const staff = () => s.view.itemSources.find((x) => x.key === slot)
  assert.deepEqual([staff().name, staff().max, staff().spells.map((x) => x.rank)], ['Makeshift staff', 0, [0, 1]])
  s.apply({ type: 'setStaffExtra', source: slot, extra: 1 })
  assert.equal(staff().max, 1)
  s.apply({ type: 'useCharges', source: slot, used: 1 })
  s.apply({ type: 'setStaffExtra', source: slot, extra: 2 })
  assert.equal(staff().issues.length, 1)
  s.apply({ type: 'rest', kind: '8h' })
  assert.deepEqual([staff().max, staff().used], [0, 0])
})

test('Staff Nexus: two spells expended from 8th and three from 16th, for any staff', async () => {
  for (const [level, most] of [[8, 8], [16, 24]]) {
    const s = await wizard(level, { thesis: 'Staff Nexus' })
    const staff = s.view.itemSources.find((x) => x.key === 'staff:class:wizard')
    assert.deepEqual(staff.expend, { spells: level < 16 ? 2 : 3, most }, `level ${level}`)
  }
})

test('Cantrip Expansion and Archwizard’s Might add to the day', async () => {
  const s = await wizard(20, { choices: { 'class-2': 'Cantrip Expansion', 'class-20': 'Archwizard\'s Might' } })
  assert.equal(caster(s).cantripSlots, 8)
  assert.equal(caster(s).slots[10], 2)
  assert.equal(value(s, 'spell-slots:class:wizard:10'), 2)
})

test('Spell Mastery: four spells of the book of different ranks, a slot more for each', async () => {
  const s = await wizard(20, { choices: { 'class-20': 'Spell Mastery' } })
  learn(s, 'spells:class:wizard:1', ['Force Barrage', 'Mystic Armor'])
  learn(s, 'spells:class:wizard:3', ['Resist Energy'])
  const slot = 'mastery:class:wizard'
  const before = { ...caster(s).slots }
  learn(s, slot, ['Force Barrage', 'Resist Energy'])
  assert.equal(caster(s).slots[1], before[1] + 1)
  assert.equal(caster(s).slots[2], before[2] + 1)
  assert.equal(s.view.choice(slot).count, 4)
  learn(s, slot, ['Force Barrage', 'Mystic Armor'])
  assert.match(JSON.stringify(s.view.slot(slot).checks || s.view.slot(slot).problems), /second spell of rank 1/)
})

test('Bonded Focus refills the pool on a Refocus', async () => {
  const s = await wizard(14, { choices: { 'class-8': 'Advanced School Spell', 'class-14': 'Bonded Focus' } })
  s.apply({ type: 'useFocus', used: 2 })
  s.apply({ type: 'rest', kind: 'refocus' })
  assert.equal(s.view.sheet.focus.used, 0)
})

test('prerequisites of the school, the curriculum and the focus pool are checked', async () => {
  const s = await wizard(10, { school: 'classFeature:school-of-unified-magical-theory' })
  assert.equal(option(s, 'class-4', 'Linked Focus').status, 'unmet')
  assert.equal(option(s, 'class-10', 'Shared Focus').status, 'ok')
  assert.equal(option(await wizard(4), 'class-4', 'Linked Focus').status, 'ok')
  const { book } = s.view
  const unread = book.list('feat').filter((e) => e.system.traits?.value?.includes('wizard'))
    .flatMap((e) => (e.system.prerequisites?.value || []).filter((p) => p.value !== 'a familiar' && JSON.stringify(prerequisiteOf(book, p.value)).includes('unread:')).map((p) => `${e.name}: ${p.value}`))
  assert.deepEqual(unread, [])
})

const member = async (level, feats = {}, background = 'Farmhand') => {
  const s = choose(await open(), { ancestry: 'Human', heritage: 'Versatile Human', background, class: 'Fighter', 'class#fighterSkill': 'Acrobatics' })
  choose(s, { 'boosts-1': { ancestry: ['str', 'int'], background: background === 'Farmhand' ? ['con'] : ['int'], backgroundFree: ['str'], class: ['str'], free: ['str', 'dex', 'con', 'int'] } })
  s.apply({ type: 'setLevel', level })
  choose(s, { 'class-2': 'Wizard Dedication', 'granted:class-2': 'classFeature:school-of-unified-magical-theory', ...feats })
  return s
}

test('Wizard Dedication: Arcana and a spellbook, a school without its abilities, and another skill if Arcana was trained', async () => {
  const s = await member(2)
  assert.equal(stat(s, 'skill:arcana').rank, 1)
  assert.equal(s.view.choice('class-2#extraSkill'), null)
  assert.deepEqual(s.view.plan.filter((x) => x.id.startsWith('granted:granted:class-2')), [])
  assert.deepEqual(focus(s), [])
  assert.equal(caster(s, 'archetype:wizard').cantripSlots, 2)

  const t = choose(await open(), { ancestry: 'Human', heritage: 'Versatile Human', background: 'Scholar', class: 'Fighter', 'class#fighterSkill': 'Acrobatics' })
  choose(t, { 'skills:class': ['arcana'] })
  t.apply({ type: 'setLevel', level: 2 })
  choose(t, { 'class-2': 'Wizard Dedication' })
  choose(t, { 'class-2#extraSkill': 'survival' })
  assert.equal(stat(t, 'skill:survival').rank, 1)
})

test("the archetype's feats: the school spell, wizard feats by Basic and Advanced Arcana, and the spellcasting", async () => {
  const s = await member(12, { 'class-4': 'Arcane School Spell', 'class-6': 'Basic Arcana', 'class-8': 'Basic Wizard Spellcasting', 'class-10': 'Advanced Arcana', 'class-12': 'Arcane Breadth' })
  assert.deepEqual(focus(s), ['spell:hand-of-the-apprentice'])
  assert.ok(value(s, 'focus-pool') >= 1)
  const basic = s.view.choice('granted:class-6').options.map((o) => o.name)
  assert.ok(basic.includes('Cantrip Expansion') && basic.includes('Reach Spell'))
  const slot = 'granted:class-10:feat'
  assert.equal(option(s, slot, 'Spell Protection Array').status, 'ok')
  assert.equal(option(s, slot, 'Split Slot').status, 'high')
  assert.deepEqual(Object.values(caster(s, 'archetype:wizard').slots), [2, 1, 1])
  choose(s, { [slot]: 'Cantrip Expansion' })
  assert.equal(caster(s, 'archetype:wizard').cantripSlots, 4)
})
