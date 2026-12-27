// The Alchemist beyond its ladder (Player Core 2 pg. 58-69 and the Alchemist archetype): research fields, versatile vials,
// advanced alchemy, the formulas the class gives, bombs, the multiclass archetype and the class feats' prerequisites.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, give, stat, status } from '../testing.js'
import { character } from '../ladders/ladder.js'
import { prerequisiteOf } from '../prerequisites/parse.js'

const FIELD = 'granted:class:research-field'
const alchemist = async (field = 'Bomber', level = 1, choices = {}) => {
  const s = await character({ class: 'Alchemist', key: 'int', choices: { [FIELD]: field } })
  s.apply({ type: 'setLevel', level })
  return choose(s, choices)
}
const option = (s, slot, name) => s.view.choice(slot).options.find((o) => o.name === name)
const slots = (s) => Object.fromEntries(s.view.sheet.crafting.filter((c) => c.maxSlots).map((c) => [c.slug, c.maxSlots]))
const vials = (s) => { const v = s.view.sheet.resources['versatile-vials']; return [v.max, v.level] }
const strike = (s, uid) => s.view.sheet.strikes.find((x) => x.uid === uid)

test('versatile vials 2 + Intelligence, advanced alchemy 4 + Intelligence, two formulas a level on top of eight', async () => {
  for (const [level, int, item] of [[1, 4, 1], [5, 4, 4], [10, 5, 4], [15, 5, 12], [20, 6, 18]]) {
    const s = await alchemist('Bomber', level)
    assert.deepEqual(vials(s), [2 + int, item], `level ${level}`)
    assert.deepEqual(slots(s), { 'advanced-alchemy': 4 + int }, `level ${level}`)
    assert.equal(s.view.sheet.formulas, 8 + 2 * (level - 1), `level ${level}`)
  }
})

test('Efficient Alchemy and Advanced Efficient Alchemy raise advanced alchemy', async () => {
  const s = await alchemist('Bomber', 10, { 'class-4': 'Efficient Alchemy (Alchemist)' })
  assert.equal(slots(s)['advanced-alchemy'], 11)
  choose(s, { 'class-10': 'Advanced Efficient Alchemy' })
  assert.equal(status(s, 'class-10'), 'ok')
  assert.equal(slots(s)['advanced-alchemy'], 13)
  s.apply({ type: 'setLevel', level: 16 })
  assert.equal(slots(s)['advanced-alchemy'], 15)
})

test('Craft Philosopher’s Stone and Improbable Elixirs add formulas', async () => {
  const s = await alchemist('Bomber', 20, { 'class-18': 'Improbable Elixirs', 'class-20': 'Craft Philosopher\'s Stone' })
  assert.equal(s.view.sheet.formulas, 46 + 6 + 1)
})

test('each research field gives its discoveries at 5, 11 and 13', async () => {
  for (const field of ['bomber', 'chirurgeon', 'mutagenist', 'toxicologist']) {
    const s = await alchemist(field[0].toUpperCase() + field.slice(1), 13)
    const ids = s.view.sheet.entries.map((e) => e.entry.id)
    for (const part of [field, `field-discovery-${field}`, `advanced-vials-${field}`, `greater-field-discovery-${field}`]) assert.ok(ids.includes(`classFeature:${part}`), part)
  }
})

test('a toxicologist resists poison from 5', async () => {
  const s = await alchemist('Toxicologist', 12)
  assert.deepEqual(s.view.sheet.defences.resistances.map((r) => [r.type, r.value]), [['poison', 6]])
})

test('a chirurgeon uses Crafting for Medicine, in the number and in prerequisites', async () => {
  const s = await alchemist('Chirurgeon', 7)
  assert.equal(stat(s, 'skill:medicine').value, stat(s, 'skill:crafting').value)
  assert.equal(stat(s, 'skill:medicine').rank, 1)
  assert.equal(option(s, 'skill-2', 'Battle Medicine').status, 'ok')
  const other = await alchemist('Bomber', 7)
  assert.equal(stat(other, 'skill:medicine').rank, 0)
  assert.equal(option(other, 'skill-2', 'Battle Medicine').status, 'unmet')
})

test('bombs: proficiency, specialization and a bomber’s bigger splash', async () => {
  const s = give(await alchemist('Bomber', 1), { fire: 'equipment:alchemists-fire-lesser', vial: 'equipment:versatile-vial' })
  assert.equal(stat(s, strike(s, 'fire').attack).rank, 1)
  const early = stat(s, strike(s, 'fire').damage).damage
  s.apply({ type: 'setLevel', level: 13 })
  assert.equal(stat(s, strike(s, 'fire').attack).rank, 2)
  const late = stat(s, strike(s, 'fire').damage)
  assert.ok(late.lines.some((l) => l.label === 'Weapon Specialization' && l.value === 2), JSON.stringify(late.lines))
  const splash = (damage) => damage.extra.find((x) => x.category === 'splash').bonus
  assert.equal(splash(early), 1)
  assert.equal(splash(late.damage), 5) // Intelligence +5
  choose(s, { 'class-8': 'Sticky Bomb' })
  assert.deepEqual(stat(s, strike(s, 'fire').damage).situational.filter((l) => /Sticky/.test(l.label)).map((l) => l.value), [5])
  assert.ok(strike(s, 'vial'))
})

test('prerequisites that name a research field, or advanced alchemy, are checked', async () => {
  for (const [field, expected] of [['Mutagenist', 'ok'], ['Bomber', 'unmet']]) {
    const s = await alchemist(field, 8)
    assert.equal(option(s, 'class-8', 'Blazing Mutagen').status, expected, field)
    assert.equal(option(s, 'class-4', 'Efficient Alchemy (Alchemist)').status, 'ok')
  }
})

test("every alchemist feat's prerequisites are read", async () => {
  const { book } = (await open()).view
  const unread = book.list('feat').filter((e) => e.system.traits?.value?.includes('alchemist'))
    .flatMap((e) => (e.system.prerequisites?.value || []).filter((p) => JSON.stringify(prerequisiteOf(book, p.value)).includes('unread:')).map((p) => `${e.name}: ${p.value}`))
  assert.deepEqual(unread, [])
})

const WIZARD = { ancestry: 'Human', heritage: 'Versatile Human', background: 'Farmhand', class: 'Wizard' }
const multiclass = async (level, wizard = {}) => {
  const s = choose(await open(), { ...WIZARD, ...wizard })
  choose(s, { 'boosts-1': { ancestry: ['str', 'int'], background: [wizard.background ? 'int' : 'str'], backgroundFree: ['con'], class: ['int'], free: ['str', 'dex', 'con', 'int'] } })
  s.apply({ type: 'setLevel', level })
  return choose(s, { 'class-2': 'Alchemist Dedication' })
}

test('Alchemist Dedication: Crafting, the class DC, bombs, four vials, quick alchemy and eight formulas', async () => {
  const s = await multiclass(2)
  assert.equal(status(s, 'class-2'), 'ok')
  assert.equal(stat(s, 'skill:crafting').rank, 1)
  assert.equal(stat(s, 'class-dc:alchemist').attribute, 'int')
  assert.deepEqual(vials(s), [4, 1])
  assert.equal(s.view.sheet.formulas, 8)
  assert.deepEqual(slots(s), {})
  assert.ok(s.view.sheet.entries.some((e) => e.entry.id === 'action:quick-alchemy'))
  assert.equal(s.view.slot('granted:class-2:trained'), null)
  assert.equal(s.view.rankWith('equipment:alchemists-fire-lesser').rank, 1)
})

test('a character already trained in Crafting gets another skill from the dedication', async () => {
  const s = choose(await open(), WIZARD)
  choose(s, { 'boosts-1': { ancestry: ['str', 'int'], background: ['str'], backgroundFree: ['con'], class: ['int'], free: ['str', 'dex', 'con', 'int'] } })
  choose(s, { 'skills:class': ['crafting', 'occultism'] })
  s.apply({ type: 'setLevel', level: 2 })
  choose(s, { 'class-2': 'Alchemist Dedication' })
  choose(s, { 'granted:class-2:trained': ['survival'] })
  assert.equal(stat(s, 'skill:survival').rank, 1)
})

test('Basic and Advanced Concoction give alchemist feats; Advanced Alchemy and Alchemical Power', async () => {
  const s = await multiclass(12)
  choose(s, { 'class-4': 'Basic Concoction' })
  const basic = s.view.choice('granted:class-4').options.map((o) => o.name)
  assert.ok(basic.includes('Quick Bomber') && !basic.includes('Healing Bomb'))
  choose(s, { 'granted:class-4': 'Quick Bomber', 'class-6': 'Advanced Concoction', 'class-8': 'Advanced Concoction' })
  assert.deepEqual(s.view.plan.filter((x) => x.label === 'Advanced Concoction feat').map((x) => x.id), ['granted:class-6:feat', 'granted:class-8:feat'])
  assert.equal(option(s, 'granted:class-6:feat', 'Combine Elixirs').status, 'high')
  assert.equal(option(s, 'granted:class-8:feat', 'Enduring Alchemy').status, 'ok')
  choose(s, { 'class-10': 'Advanced Alchemy', 'skill-increase-3': 'crafting', 'skill-increase-7': 'crafting', 'class-12': 'Alchemical Power' })
  assert.deepEqual(slots(s), { 'advanced-alchemy': 4 })
  assert.equal(status(s, 'class-12'), 'ok')
  assert.equal(stat(s, 'class-dc:alchemist').rank, 2)
  assert.equal(stat(s, 'class-dc:alchemist').attribute, 'int')
})

test('Voluminous Vials: 5 vials, 6 from level 12, 7 from 18', async () => {
  const s = await multiclass(20)
  choose(s, { 'skill-increase-3': 'crafting', 'class-4': 'Basic Concoction', 'class-6': 'Voluminous Vials' })
  assert.equal(vials(s)[0], 5)
  assert.equal(option(s, 'class-8', 'Voluminous Vials').status, 'unmet')
  choose(s, { 'class-12': 'Voluminous Vials' })
  assert.equal(status(s, 'class-12'), 'ok')
  assert.equal(vials(s)[0], 6)
  assert.equal(option(s, 'class-16', 'Voluminous Vials').status, 'unmet')
  choose(s, { 'class-18': 'Voluminous Vials' })
  assert.equal(vials(s)[0], 7)
})
