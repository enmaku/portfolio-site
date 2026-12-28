// The Druid beyond its ladder (Player Core pg. 122-135 and the Druid multiclass archetype): the nine orders, order
// spells, prepared primal casting, Voice of Nature and Wildsong, the animal companion and the leshy familiar, the
// shape and focus feats, and the archetype's features.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, stat, value } from '../testing.js'
import { character } from '../ladders/ladder.js'

const KEY = 'class:druid'
const ORDER = 'granted:class:druidic-order'
const VOICE = 'granted:class:voice-of-nature'
const druid = async (order = 'Leaf Order', level = 1, choices = {}) => {
  const s = await character({ class: 'Druid', key: 'wis', choices: { [ORDER]: order, [VOICE]: 'Animal Empathy' } })
  if (level > 1) s.apply({ type: 'setLevel', level })
  return choose(s, choices)
}
const source = (s, key = KEY) => s.view.casting.find((c) => c.key === key)
const rank = (s, skill) => stat(s, `skill:${skill}`).rank
const focus = (s) => s.view.sheet.focus.spells.map((x) => x.name).sort()
const names = (list = []) => list.map((x) => x.name)
const option = (s, slot, name) => s.view.choice(slot)?.options?.find((o) => o.name === name)
const has = (s, id) => s.view.sheet.entries.some((e) => e.entry.id === id)

// Each order's entry: skill, the 1st-level druid feat it grants, and its initial order spell.
const ORDERS = [
  ['Animal Order', 'athletics', 'feat:animal-companion', 'Heal Animal'],
  ['Cultivation Order', 'crafting', 'feat:leshy-familiar', 'Cornucopia'],
  ['Flame Order', 'acrobatics', 'feat:fire-lung', 'Wildfire'],
  ['Leaf Order', 'diplomacy', 'feat:leshy-familiar', 'Cornucopia'],
  ['Spore Order', 'intimidation', 'feat:leshy-familiar', 'Mushroom Patch'],
  ['Stone Order', 'crafting', 'feat:steadying-stone', 'Crushing Ground'],
  ['Storm Order', 'acrobatics', 'feat:storm-born', 'Tempest Surge'],
  ['Untamed Order', 'intimidation', 'feat:untamed-form', 'Untamed Shift'],
  ['Wave Order', 'medicine', 'feat:shore-step', 'Rising Surf'],
]

test('all nine orders give their skill, 1st-level feat and order spell', async () => {
  for (const [order, skill, feat, spell] of ORDERS) {
    const s = await druid(order)
    assert.equal(rank(s, skill), 1, `${order}: ${skill}`)
    assert.ok(has(s, feat), `${order}: ${feat}`)
    assert.ok(focus(s).includes(spell), `${order}: ${spell}`)
    assert.deepEqual([s.view.sheet.focus.sources.druid.tradition, s.view.sheet.focus.sources.druid.attribute], ['primal', 'wis'], order)
    assert.equal(s.view.sheet.focus.pool, order === 'Untamed Order' ? 2 : 1, order)
  }
  const untamed = await druid('Untamed Order')
  assert.deepEqual(focus(untamed), ['Untamed Form', 'Untamed Shift'])
})

test('Voice of Nature offers Animal or Plant Empathy, and Wildsong is known', async () => {
  const s = await druid()
  assert.deepEqual(s.view.choice(VOICE).options.map((o) => o.name), ['Animal Empathy', 'Plant Empathy'])
  assert.ok(has(s, 'feat:animal-empathy'))
  assert.ok(s.view.sheet.languages.some((l) => l.name === 'Wildsong'))
  choose(s, { [VOICE]: 'Plant Empathy' })
  assert.ok(has(s, 'feat:plant-empathy'))
  assert.ok(!has(s, 'feat:animal-empathy'))
})

const PER_DAY = ['2', '3', '32', '33', '332', '333', '3332', '3333', '33332', '33333', '333332', '333333', '3333332', '3333333', '33333332', '33333333', '333333332', '333333333', '3333333331', '3333333331']
test('prepared spells a day follow the Druid Spells per Day table, with a 10th-rank slot from 19th', async () => {
  const s = await druid()
  for (const [i, row] of PER_DAY.entries()) {
    s.apply({ type: 'setLevel', level: i + 1 })
    const expected = Object.fromEntries([...row].map((n, r) => [r + 1, Number(n)]))
    assert.deepEqual(source(s).slots, expected, `level ${i + 1}`)
    assert.equal(source(s).cantripSlots, 5)
  }
  choose(s, { 'class-20': "Hierophant's Power" })
  assert.equal(source(s).slots[10], 2)
})

test('spells are prepared from the primal list with no spellbook: cantrips, primal spells, and other traditions flagged', async () => {
  const s = await druid()
  assert.ok(!s.view.plan.some((x) => x.kind === 'spells'))
  assert.equal(source(s).fromList, true)
  assert.deepEqual([source(s).tradition, source(s).ability], ['primal', 'wis'])
  s.apply({ type: 'setCantrip', source: KEY, spell: 'spell:detect-magic' })
  s.apply({ type: 'prepare', source: KEY, spell: 'spell:heal', rank: 1 })
  s.apply({ type: 'prepare', source: KEY, spell: 'spell:bless', rank: 1 })
  assert.deepEqual(names(source(s).cantrips), ['Detect Magic'])
  assert.deepEqual(names(source(s).prepared[1]), ['Heal', 'Bless'])
  assert.ok(source(s).issues.some((i) => i === 'Bless is not on the primal list'), source(s).issues.join())
  assert.ok(names(source(s).spellbook).includes('Bless'))
})

test('feats that give a focus spell add it to the focus pool, three points at most', async () => {
  const storm = await druid('Storm Order', 18, { 'class-8': 'Wind Caller' })
  assert.deepEqual(focus(storm), ['Stormwind Flight', 'Tempest Surge'])
  choose(storm, { 'class-18': 'Invoke Disaster' })
  assert.deepEqual(focus(storm), ['Storm Lord', 'Stormwind Flight', 'Tempest Surge'])
  assert.equal(storm.view.sheet.focus.pool, 3)
  const spore = await druid('Spore Order', 6, { 'class-6': 'Fungal Exhalation' })
  assert.ok(focus(spore).includes('Fungal Exhalation'))
  const leaf = await druid('Leaf Order', 16, { 'class-16': 'Impaling Briars' })
  assert.ok(focus(leaf).includes('Impaling Briars'))
})

test('Primal Focus refills the focus pool on a Refocus', async () => {
  const s = await druid('Storm Order', 12, { 'class-8': 'Wind Caller' })
  assert.equal(s.view.sheet.focus.pool, 2)
  const spent = () => { s.apply({ type: 'useFocus', used: 2 }); s.apply({ type: 'rest', kind: 'refocus' }); return s.view.sheet.focus.used }
  assert.equal(spent(), 1)
  choose(s, { 'class-12': 'Primal Focus' })
  assert.equal(spent(), 0)
})

test('the order’s companion: Animal Companion, then Mature, Incredible and Specialized (Druid)', async () => {
  const s = await druid('Animal Order', 20)
  const companion = () => s.view.pets.find((p) => p.key === 'companion')
  assert.ok(companion(), 'Animal Order grants Animal Companion')
  s.apply({ type: 'pet', pet: 'companion', choice: 'animal', value: 'animal:bear' })
  assert.ok(companion().stats, 'the bear has numbers')
  choose(s, { 'class-4': 'Mature Animal Companion (Druid)' })
  choose(s, { 'class-8': 'Incredible Companion (Druid)' })
  s.apply({ type: 'pet', pet: 'companion', choice: 'incredible', value: 'incredible:nimble' })
  assert.deepEqual(companion().advances, { mature: true, incredible: 'Nimble', specializations: [] })
  choose(s, { 'class-14': 'Specialized Companion (Druid)' })
  s.apply({ type: 'pet', pet: 'companion', choice: 'spec:0', value: 'specialization:ambusher' })
  assert.deepEqual(companion().advances.specializations, ['Ambusher'])
  choose(s, { 'class-16': 'Specialized Companion (Druid)', 'class-18': 'Specialized Companion (Druid)' })
  assert.equal(option(s, 'class-20', 'Specialized Companion (Druid)').status, 'taken')
})

test('the leaf family’s leshy familiar and Leshy Familiar Secrets', async () => {
  for (const order of ['Leaf Order', 'Spore Order', 'Cultivation Order']) {
    const s = await druid(order, 4)
    const familiar = () => s.view.pets.find((p) => p.key === 'familiar')
    assert.ok(familiar(), order)
    const today = () => familiar().choices.find((c) => c.key === 'abilities')
    assert.equal(today().count, 2)
    assert.equal(today().options.find((o) => o.name === 'Grasping Tendrils').why, 'Needs Leshy Familiar Secrets')
    choose(s, { 'class-4': 'Leshy Familiar Secrets' })
    assert.equal(today().count, 3)
    assert.equal(today().options.find((o) => o.name === 'Grasping Tendrils').why, '')
  }
  const leaf = await druid('Leaf Order')
  assert.ok(has(leaf, 'feat:leshy-familiar'))
})

test('Order Explorer takes another order for its feat and membership only, and Order Magic gives its order spell', async () => {
  const s = await druid('Storm Order', 8)
  assert.equal(option(s, 'class-2', 'Order Explorer').status, 'ok')
  choose(s, { 'class-2': 'Order Explorer' })
  const pick = 'granted:class-2'
  assert.equal(option(s, pick, 'Storm Order').status, 'unmet') // an order other than your own
  choose(s, { [pick]: 'Leaf Order' })
  assert.equal(rank(s, 'diplomacy'), 0) // no other benefit of the order: no skill
  assert.ok(has(s, 'feat:leshy-familiar'))
  assert.deepEqual(focus(s), ['Tempest Surge'])
  choose(s, { 'class-4': 'Order Magic' })
  const first = 'class-4#orderMagic'
  assert.equal(option(s, first, 'Cornucopia').why, '')
  assert.equal(option(s, first, 'Mushroom Patch').why, 'Not open to this character') // not an order taken with Order Explorer
  assert.equal(option(s, first, 'Tempest Surge').why, 'Not open to this character') // your own order doesn't count
  choose(s, { [first]: 'Cornucopia' })
  assert.deepEqual(focus(s), ['Cornucopia', 'Tempest Surge'])
  choose(s, { 'class-6': 'Order Explorer' })
  choose(s, { 'granted:class-6': 'Spore Order' })
  choose(s, { 'class-8': 'Order Magic' })
  choose(s, { 'class-8#orderMagic': 'Cornucopia' })
  assert.deepEqual(s.view.slot('class-8#orderMagic').problems.map((p) => p.code), ['taken-twice'])
})

test('the spore and cultivation orders count as the leaf order for prerequisites', async () => {
  for (const order of ['Spore Order', 'Cultivation Order']) {
    const s = await druid(order, 20)
    assert.equal(option(s, 'class-16', 'Impaling Briars').status, 'ok', order)
    assert.equal(option(s, 'class-4', 'Leshy Familiar Secrets').status, 'ok', order)
    assert.deepEqual(focus(s).includes(order === 'Spore Order' ? 'Mushroom Patch' : 'Cornucopia'), true)
  }
  const leaf = await druid('Leaf Order', 20)
  assert.equal(option(leaf, 'class-6', 'Fungal Exhalation').status, 'unmet')
  assert.equal(option(leaf, 'class-6', 'Hedge Prison').status, 'unmet')
})

test('prerequisites naming orders, order spells, Untamed Form, Wind Caller and the companion are checked', async () => {
  const storm = await druid('Storm Order', 20)
  assert.equal(option(storm, 'class-6', 'Storm Retribution').status, 'ok')
  assert.equal(option(storm, 'class-8', 'Wind Caller').status, 'ok')
  assert.equal(option(storm, 'class-18', 'Invoke Disaster').status, 'unmet')
  const leaf = await druid('Leaf Order', 20)
  const retribution = option(leaf, 'class-6', 'Storm Retribution')
  assert.equal(retribution.status, 'unmet')
  assert.ok(retribution.checks.some((c) => c.text === 'tempest surge order spell' && c.ok === false))
  assert.equal(option(leaf, 'class-14', 'Specialized Companion (Druid)').status, 'unmet')
  assert.equal(option(leaf, 'class-10', 'Plant Shape').status, 'ok')
  const untamed = await druid('Untamed Order', 20)
  assert.equal(option(untamed, 'class-4', 'Form Control').status, 'ok')
  assert.equal(option(untamed, 'class-14', 'Reactive Transformation').status, 'unmet')
  assert.equal(option(untamed, 'class-6', 'Insect Shape').status, 'ok')
})

test('Fey Caller and Forgotten Presence add their spells to the primal spell list', async () => {
  const s = await druid('Leaf Order', 8, { 'class-8': 'Fey Caller' })
  assert.deepEqual(names(source(s).spellbook).sort(), ['Illusory Disguise', 'Illusory Object', 'Illusory Scene'])
  s.apply({ type: 'setLevel', level: 10 })
  choose(s, { 'class-10': 'Forgotten Presence' })
  s.apply({ type: 'prepare', source: KEY, spell: 'spell:illusory-disguise', rank: 1 })
  s.apply({ type: 'prepare', source: KEY, spell: 'spell:bless', rank: 1 })
  assert.deepEqual(source(s).issues.filter((i) => /list/.test(i)), ['Bless is not on the primal list'])
})

test('Grown of Oak and True Shapeshifter add their innate spells', async () => {
  const s = await druid('Leaf Order', 20, { 'class-6': 'Grown of Oak', 'class-20': 'True Shapeshifter' })
  const innate = s.view.sheet.innate.map((x) => [x.name, x.rank, x.tradition, x.uses])
  assert.deepEqual(innate, [['Oaken Resilience', 9, 'primal', null], ['Nature Incarnate', 10, 'primal', 1]])
  assert.ok(s.view.book.list('action').some((a) => a.id === 'action:true-shapeshift'))
})

const FIGHTER = { ancestry: 'Human', heritage: 'Versatile Human', background: 'Farmhand', class: 'Fighter', 'class#fighterSkill': 'Acrobatics' }
const multiclass = async (level, choices = {}) => {
  const s = choose(await open(), FIGHTER)
  choose(s, { 'boosts-1': { ancestry: ['str', 'wis'], background: ['str'], backgroundFree: ['con'], class: ['str'], free: ['str', 'dex', 'con', 'wis'] } })
  s.apply({ type: 'setLevel', level })
  choose(s, { 'class-2': 'Druid Dedication', 'granted:class-2': 'Leaf Order', ...choices })
  return s
}
const ARCHETYPE = 'archetype:druid'

test('Druid Dedication gives a skill instead for each it trains that is already trained', async () => {
  const ranger = { ancestry: 'Human', heritage: 'Versatile Human', background: 'Herbalist', class: 'Fighter', 'class#fighterSkill': 'Acrobatics' }
  const s = choose(await open(), ranger)
  choose(s, { 'boosts-1': { ancestry: ['str', 'wis'], background: ['str'], backgroundFree: ['con'], class: ['str'], free: ['str', 'dex', 'con', 'wis'] } })
  s.apply({ type: 'setLevel', level: 2 })
  choose(s, { 'class-2': 'Druid Dedication', 'granted:class-2': 'Leaf Order' })
  assert.equal(rank(s, 'nature'), 1) // Herbalist already trained it
  const slot = s.view.plan.find((x) => x.id === 'granted:class-2:trained')
  assert.deepEqual([slot.kind, slot.count, slot.level], ['skills', 1, 2])
})

test('Druid Dedication gives the order’s skill and Nature, Wildsong, and primal prepared casting with two cantrips', async () => {
  const s = await multiclass(2)
  assert.equal(rank(s, 'nature'), 1)
  assert.equal(rank(s, 'diplomacy'), 1)
  assert.ok(s.view.sheet.languages.some((l) => l.name === 'Wildsong'))
  assert.ok(!has(s, 'feat:leshy-familiar')) // no other ability from the order
  assert.deepEqual(focus(s), [])
  const caster = source(s, ARCHETYPE)
  assert.deepEqual([caster.tradition, caster.ability, caster.cantripSlots, caster.ranks, caster.slots], ['primal', 'wis', 2, [], {}])
  assert.equal(caster.fromList, true)
})

test('Order Spell gives the chosen order’s focus spell and a focus pool', async () => {
  const s = await multiclass(4)
  assert.equal(option(s, 'class-4', 'Order Spell').status, 'ok')
  choose(s, { 'class-4': 'Order Spell' })
  assert.deepEqual(focus(s), ['Cornucopia'])
  assert.equal(s.view.sheet.focus.pool, 1)
})

test('Basic, Expert and Master Druid Spellcasting and Primal Breadth, with Nature’s ranks for the prerequisites', async () => {
  const s = await multiclass(20, { 'class-4': 'Basic Druid Spellcasting', 'class-8': 'Primal Breadth' })
  assert.equal(option(s, 'class-12', 'Expert Druid Spellcasting').status, 'unmet')
  choose(s, { 'skill-increase-3': 'nature', 'skill-increase-7': 'nature', 'skill-increase-15': 'nature' })
  assert.equal(option(s, 'class-12', 'Expert Druid Spellcasting').status, 'ok')
  choose(s, { 'class-12': 'Expert Druid Spellcasting' })
  assert.equal(option(s, 'class-18', 'Master Druid Spellcasting').status, 'ok')
  choose(s, { 'class-18': 'Master Druid Spellcasting' })
  const caster = source(s, ARCHETYPE)
  assert.deepEqual(caster.ranks, [1, 2, 3, 4, 5, 6, 7, 8])
  assert.deepEqual(caster.ranks.map((r) => caster.slots[r]), [2, 2, 2, 2, 2, 2, 1, 1])
})

test('Basic and Advanced Wilding give druid feats, the latter at half the character’s level', async () => {
  const s = await multiclass(12, { 'class-4': 'Basic Wilding' })
  const basic = s.view.plan.find((x) => x.grantedBy === 'class-4' && x.kind === 'feat')
  assert.equal(option(s, basic.id, 'Leshy Familiar').status, 'ok')
  assert.equal(option(s, basic.id, 'Form Control'), undefined) // only 1st- and 2nd-level druid feats
  choose(s, { [basic.id]: 'Leshy Familiar' })
  assert.ok(s.view.pets.some((p) => p.key === 'familiar'))
  choose(s, { 'class-12': 'Advanced Wilding' })
  const advanced = s.view.plan.find((x) => x.grantedBy === 'class-12' && x.kind === 'feat')
  assert.equal(option(s, advanced.id, 'Leshy Familiar Secrets').status, 'ok') // 4th level, under half of 12
  assert.equal(option(s, advanced.id, 'Impaling Briars').status, 'high') // 16th level, over it
})

test('the Druid Dedication is barred to a druid, and Primal Focus refills the archetype’s focus pool', async () => {
  const own = await druid('Leaf Order', 20)
  assert.equal(option(own, 'class-2', 'Druid Dedication').status, 'unmet')
  assert.match(option(own, 'class-2', 'Druid Dedication').why, /already a Druid/)
  const s = await multiclass(16, { 'class-4': 'Order Spell', 'class-12': 'Advanced Wilding', 'class-16': 'Advanced Wilding' })
  const slot = s.view.plan.find((x) => x.grantedBy === 'class-16' && x.kind === 'feat').id
  choose(s, { [slot]: 'Primal Focus' })
  assert.equal(has(s, 'feat:primal-focus'), true)
  s.apply({ type: 'useFocus', used: 1 })
  s.apply({ type: 'rest', kind: 'refocus' })
  assert.equal(s.view.sheet.focus.used, 0)
  assert.equal(value(s, 'focus-pool'), 1)
})
