// The Commander beyond its ladder (Pathfinder Battlecry!, Commander class and Commander archetype): the folio and the tactics
// prepared from it, the banner, class feats that change numbers, the multiclass archetype and prerequisites.
import test from 'node:test'
import assert from 'node:assert/strict'
import { choose, give, value, stat, status } from '../testing.js'
import { character } from '../ladders/ladder.js'

const made = async (cls, key, level, choices = {}) => {
  const s = await character({ class: cls, key })
  s.apply({ type: 'setLevel', level })
  return choose(s, choices)
}
const commander = (level = 1, choices = {}) => made('Commander', 'int', level, choices)
// A fighter with Intelligence +2 for the dedication: Strength and Intelligence from the ancestry, both kept up.
async function fighter(level, choices = {}) {
  const s = await character({ class: 'Fighter', key: 'str' })
  const free = ['str', 'int', 'con', 'wis']
  choose(s, { 'boosts-1': { ancestry: ['str', 'int'], background: ['con'], backgroundFree: ['str'], class: ['str'], free }, ...Object.fromEntries([5, 10, 15, 20].map((l) => [`boosts-${l}`, { free }])) })
  s.apply({ type: 'setLevel', level })
  return choose(s, choices)
}
const has = (s, id) => s.view.sheet.entries.some((e) => e.entry.id === id)
const option = (s, slot, name) => s.view.choice(slot).options.find((o) => o.name === name)
const moment = (s, key) => stat(s, key).situational.map((l) => [l.label, l.value])
const prepared = (s) => s.view.plan.filter((x) => x.id.startsWith('daily:tactic-')).map((x) => x.id)
const folioSlots = (s) => s.view.plan.filter((x) => /Tactic$/.test(x.id) && x.level <= s.view.level).map((x) => x.id)
const offered = (s, slot) => s.view.choice(slot).options.filter((o) => o.status === 'ok').map((o) => o.name)

/** Fill every open folio choice with the first tactic it still offers. */
function learn(s) {
  for (const id of folioSlots(s)) {
    if (s.view.slot(id).value) continue
    s.apply({ type: 'choose', slot: id, value: s.view.choice(id).options.find((o) => o.status === 'ok').id })
  }
  return s
}

test('the folio holds 5, 7, 9 and 11 tactics, and 3, 4, 5 and 6 are prepared', async () => {
  const s = await commander()
  for (const [level, folio, count] of [[1, 5, 3], [6, 5, 3], [7, 7, 4], [15, 9, 5], [19, 11, 6], [20, 11, 6]]) {
    s.apply({ type: 'setLevel', level })
    assert.equal(folioSlots(s).length, folio, `folio at ${level}`)
    assert.equal(prepared(s).length, count, `prepared at ${level}`)
  }
})

test('the book counts in the table are what the plan gives', async () => {
  const s = await commander(20)
  const rows = s.view.book.tactics.filter((r) => ['class:commander', 'classFeature:expert-tactician', 'classFeature:master-tactician', 'classFeature:legendary-tactician'].includes(r.from))
  assert.equal(rows.reduce((n, r) => n + r.folio, 0), folioSlots(s).length)
  assert.equal(rows.reduce((n, r) => n + r.prepared, 0), prepared(s).length)
})

test('a tactic is learned once, at the tier its feature reaches', async () => {
  const s = await commander(7, { 'granted:class:tactics:firstTactic': 'Strike Hard!' })
  assert.equal(option(s, 'granted:class:tactics:secondTactic', 'Strike Hard!').status, 'taken')
  assert.ok(!option(s, 'granted:class:tactics:secondTactic', 'Alley-Oop'))
  assert.ok(option(s, 'granted:class:expert-tactician:firstTactic', 'Alley-Oop'))
})

test('prepared tactics are chosen from the folio, each once', async () => {
  const s = learn(await commander(1))
  const folio = folioSlots(s).map((id) => s.view.slot(id).value.name ?? s.view.slot(id).value)
  assert.equal(s.view.choice('daily:tactic-1').options.length, 5)
  const [first] = s.view.choice('daily:tactic-1').options
  assert.ok(folio.length === 5 && first.status === 'ok')
  choose(s, { 'daily:tactic-1': first.name })
  assert.equal(option(s, 'daily:tactic-2', first.name).status, 'taken')
  assert.equal(status(s, 'daily:tactic-1'), 'ok')
  choose(s, { 'daily:tactic-2': first.id })
  assert.notEqual(status(s, 'daily:tactic-2'), 'ok')
})

test('Efficient Preparation prepares one more, Tactical Expansion learns two more', async () => {
  const s = await commander(8, { 'class-6': 'Efficient Preparation', 'class-2': 'Tactical Expansion' })
  assert.equal(prepared(s).length, 5)
  assert.equal(folioSlots(s).length, 9)
})

test('the banner: +1 against fear, and Glorious Banner more', async () => {
  const s = await commander(1)
  assert.ok(moment(s, 'save:will').some(([label, v]) => label.startsWith("Commander's Banner") && v === 1))
  const top = await commander(20, { 'class-20': 'Glorious Banner' })
  assert.deepEqual(moment(top, 'save:will').filter(([l]) => /Banner/.test(l)).map(([, v]) => v), [2])
  for (const key of ['ac', 'save:fortitude', 'save:reflex']) assert.ok(moment(top, key).some(([l, v]) => l === 'Glorious Banner' && v === 1), key)
})

test('Armored Regiment Training: heavy armor is 1 Bulk lighter', async () => {
  const s = await commander(1)
  give(s, { plate: 'equipment:full-plate', mail: 'equipment:breastplate' })
  const before = { ...s.view.bulk.of }
  choose(s, { 'class-1': 'Armored Regiment Training' })
  assert.equal(s.view.bulk.of.plate, before.plate - 1)
  assert.equal(s.view.bulk.of.mail, before.mail)
})

test("Officer's Medical Training: Medicine with Intelligence, and Battle Medicine", async () => {
  const s = await commander(1, { 'class-1': "Officer's Medical Training" })
  assert.equal(status(s, 'class-1'), 'ok')
  assert.ok(has(s, 'feat:battle-medicine'))
  assert.equal(value(s, 'skill:medicine'), 4 + 3)
})

test("Deceptive Tactics: Warfare Lore counts as Deception for feats on Feint and Create a Diversion", async () => {
  const s = await commander(7, { 'class-1': 'Deceptive Tactics' })
  assert.ok(has(s, 'feat:lengthy-diversion'))
  const without = await commander(7)
  assert.equal(option(s, 'skill-6', 'Confabulator').status, 'ok') // needs expert in Deception
  assert.equal(option(without, 'skill-6', 'Confabulator').status, 'unmet')
})

test("the Commander's Companion grows with Battle-Tested and Battle-Hardened Companion", async () => {
  const s = await commander(1, { 'class-1': "Commander's Companion" })
  assert.equal(s.view.pets.length, 1)
  s.apply({ type: 'setLevel', level: 16 })
  choose(s, { 'class-6': 'Battle-Tested Companion', 'class-10': 'Battle-Hardened Companion', 'class-16': 'Peerless Mascot Companion' })
  for (const slot of ['class-6', 'class-10', 'class-16']) assert.equal(status(s, slot), 'ok', slot)
  const rows = s.view.pets[0].choices
  assert.deepEqual(rows.find((r) => r.key === 'incredible').options.filter((o) => !o.why).map((o) => o.name), ['Nimble', 'Savage'])
  assert.ok(rows.find((r) => r.key === 'spec:0').options.some((o) => o.name === 'Peerless Mascot'))
})

test('prerequisites that name commander options are checked', async () => {
  const s = await commander(20)
  assert.equal(option(s, 'class-20', 'Practiced Reflexes').status, 'unmet')
  assert.equal(option(s, 'class-10', 'Drilled Reflexes').status, 'ok')
  assert.equal(option(s, 'class-12', 'Fortunate Blow').status, 'unmet')
  assert.equal(option(s, 'class-16', 'Confusing Commands').status, 'unmet')
  choose(s, { 'class-2': 'Guiding Shot' })
  assert.equal(option(s, 'class-12', 'Fortunate Blow').status, 'ok')
})

/* ---------- the multiclass archetype ---------- */

test('the dedication: a folio of two, one prepared, class DC and Warfare Lore', async () => {
  const s = await fighter(2, { 'class-2': 'Commander Dedication' })
  assert.equal(folioSlots(s).length, 2)
  assert.equal(prepared(s).length, 1)
  assert.equal(stat(s, 'skill:lore:Warfare').rank, 1)
  assert.equal(stat(s, 'class-dc:commander').rank, 1)
  assert.equal(moment(s, 'save:will').filter(([l]) => /Banner/.test(l)).length, 0)
})

test('the dedication: another Lore when Warfare Lore is trained already', async () => {
  const s = await fighter(2, { 'skills:class': ['lore:Warfare'], 'class-2': 'Commander Dedication' })
  const slot = 'granted:class-2:trained'
  assert.equal(s.view.choice(slot).count, 1)
  assert.ok(s.view.choice(slot).options.every((o) => o.id.startsWith('lore:')))
  choose(s, { [slot]: ['lore:Sailing'] })
  assert.equal(stat(s, 'skill:lore:Sailing').rank, 1)
})

test('Tactical Excellence: two more tactics and one more prepared, expert tactics the second time', async () => {
  const s = await fighter(8, { 'class-2': 'Commander Dedication', 'class-4': 'Tactical Excellence' })
  assert.equal(folioSlots(s).length, 4)
  assert.equal(prepared(s).length, 2)
  assert.ok(!option(s, 'granted:class-4:firstTactic', 'Alley-Oop'))
  choose(s, { 'class-8': 'Tactical Excellence' })
  assert.equal(status(s, 'class-8'), 'ok')
  assert.equal(prepared(s).length, 3)
  assert.ok(offered(s, 'granted:class-8:firstTactic').includes('Alley-Oop'))
})

test("Basic and Advanced Field Training give commander feats; Officer's Medical Training needs three prepared", async () => {
  const s = await fighter(12, { 'class-2': 'Commander Dedication', 'class-4': 'Basic Field Training', 'class-6': 'Advanced Field Training' })
  assert.equal(option(s, 'granted:class-4', "Officer's Medical Training").status, 'unmet')
  assert.equal(option(s, 'granted:class-6:feat', 'Unsteadying Strike').status, 'high')
})

test("Officer's Expertise and Mastery raise the class DC and Warfare Lore", async () => {
  const s = await fighter(18, { 'class-2': 'Commander Dedication', 'class-12': "Officer's Expertise" })
  assert.equal(stat(s, 'class-dc:commander').rank, 3 - 1)
  assert.equal(stat(s, 'skill:lore:Warfare').rank, 2)
  choose(s, { 'class-18': "Officer's Mastery" })
  assert.equal(stat(s, 'class-dc:commander').rank, 3)
  assert.equal(stat(s, 'skill:lore:Warfare').rank, 3)
})

test("Officer's Expertise: another Lore when already expert in Warfare Lore", async () => {
  const s = await fighter(12, { 'skills:class': ['lore:Sailing'], 'class-2': 'Commander Dedication', 'skill-increase-3': 'lore:Warfare', 'class-12': "Officer's Expertise" })
  choose(s, { 'class-12#otherLore': 'lore:Sailing' })
  assert.equal(stat(s, 'skill:lore:Sailing').rank, 2)
  assert.equal(stat(s, 'skill:lore:Warfare').rank, 2)
})
