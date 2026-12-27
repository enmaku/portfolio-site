// The Investigator beyond its ladder (Player Core 2 pg. 100-107 and the Investigator archetype): methodologies, Skillful Lessons,
// Devise a Stratagem's situational numbers, the multiclass archetype and the class feats' prerequisites.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, give, value, stat, status } from '../testing.js'
import { character } from '../ladders/ladder.js'
import { prerequisiteOf } from '../prerequisites/parse.js'

const METHOD = 'granted:class:methodology'
const investigator = async (method = 'Forensic Medicine', level = 1, choices = {}) => {
  const s = await character({ class: 'Investigator', key: 'int', choices: { [METHOD]: `${method} Methodology` } })
  s.apply({ type: 'setLevel', level })
  choose(s, choices)
  return give(s, { rapier: 'equipment:rapier', sword: 'equipment:greatsword', staff: 'equipment:staff', javelin: 'equipment:javelin', bow: 'equipment:shortbow' })
}
const strike = (s, uid) => s.view.sheet.strikes.find((x) => x.uid === uid)
const lines = (s, key) => (stat(s, key).situational || []).map((m) => [m.label, m.value])
const attack = (s, uid) => lines(s, strike(s, uid).attack)
const damage = (s, uid) => lines(s, strike(s, uid).damage)
const labelled = (list, re) => list.filter(([label]) => re.test(label))
const has = (s, id) => s.view.sheet.entries.some((e) => e.entry.id === id)
const option = (s, slot, name) => s.view.choice(slot).options.find((o) => o.name === name)

test('each methodology trains its skill and gives its feats and actions', async () => {
  const given = {
    'Alchemical Sciences': ['crafting', ['feat:alchemical-crafting', 'action:quick-tincture']],
    Empiricism: ['arcana', ['feat:thats-odd', 'action:expeditious-inspection']],
    'Forensic Medicine': ['medicine', ['feat:forensic-acumen', 'feat:battle-medicine']],
    Interrogation: ['diplomacy', ['feat:no-cause-for-alarm', 'action:pointed-question']],
  }
  for (const [method, [skill, ids]] of Object.entries(given)) {
    const s = await investigator(method, 1, method === 'Empiricism' ? { [`${METHOD}#skill`]: 'arcana' } : {})
    assert.equal(stat(s, `skill:${skill}`).rank, 1, method)
    for (const id of ids) assert.ok(has(s, id), `${method}: ${id}`)
  }
})

test('alchemical sciences: versatile vials equal to Intelligence, more with Alchemical Discoveries', async () => {
  const s = await investigator('Alchemical Sciences', 5)
  const int = s.view.sheet.attributes.int.modifier
  assert.equal(s.view.sheet.resources['versatile-vials'].max, int)
  choose(s, { 'skill-increase-3': 'crafting', 'class-4': 'Alchemical Discoveries' })
  assert.equal(s.view.sheet.resources['versatile-vials'].max, int + 1)
})

test('Skillful Lessons: a skill feat at 3 and every odd level after, for a mental skill', async () => {
  const s = await investigator('Forensic Medicine', 20)
  const extra = s.view.plan.filter((x) => x.label === 'Skillful Lessons feat')
  assert.ok(extra.every((x) => x.id === `skill-${x.level}`))
  assert.deepEqual(extra.map((x) => x.level), [3, 5, 7, 9, 11, 13, 15, 17, 19])
  choose(s, { 'skill-increase-2': 'athletics', 'skill-increase-3': 'diplomacy' })
  assert.equal(option(s, 'skill-3', 'Bargain Hunter').status, 'ok')
  assert.equal(option(s, 'skill-3', 'Additional Lore').status, 'ok')
  assert.equal(option(s, 'skill-3', 'Titan Wrestler').status, 'other')
  assert.equal(option(s, 'skill-2', 'Titan Wrestler').status, 'ok')
  assert.equal(option(s, 'skill-3', 'Assurance').status, 'unchecked')
  assert.equal(option(s, 'skill-3', 'Toughness').status, 'other')
})

test('Devise a Stratagem: Intelligence on the attack and Strategic Strike only with a weapon that takes it', async () => {
  for (const [level, dice] of [[1, 1], [5, 2], [9, 3], [13, 4], [17, 5]]) {
    const s = await investigator('Forensic Medicine', level)
    assert.deepEqual(labelled(damage(s, 'rapier'), /Strategic/), [[`Strategic Strike: ${dice}d6`, 0]], `level ${level}`)
  }
  const s = await investigator()
  for (const uid of ['rapier', 'bow']) assert.equal(labelled(attack(s, uid), /Devise/).length, 1, uid)
  for (const uid of ['sword', 'staff', 'javelin']) {
    assert.deepEqual(labelled(attack(s, uid), /Devise/), [], uid)
    assert.deepEqual(labelled(damage(s, uid), /Strategic/), [], uid)
  }
})

test('the skill stratagem and Pursue a Lead are situational on Intelligence, Wisdom and Charisma checks', async () => {
  const s = await investigator('Forensic Medicine', 9)
  for (const key of ['perception', 'skill:society', 'skill:medicine', 'skill:diplomacy']) {
    assert.deepEqual(labelled(lines(s, key), /Skill Stratagem/).map(([, v]) => v), [1], key)
    assert.deepEqual(labelled(lines(s, key), /Pursue a Lead/).map(([, v]) => v), [2], key)
  }
  assert.deepEqual(labelled(lines(s, 'skill:athletics'), /Skill Stratagem/), [])
})

test('Takedown Expert, Athletic Strategist, Ongoing Strategy, Known Weaknesses and Defensive Stratagem', async () => {
  const s = await investigator('Forensic Medicine', 12, { 'class-1': 'Takedown Expert', 'class-10': 'Ongoing Strategy' })
  assert.equal(labelled(damage(s, 'rapier'), /Ongoing Strategy/)[0][1], 3)
  assert.deepEqual(labelled(damage(s, 'javelin'), /Ongoing Strategy/), [])

  const k = await investigator('Forensic Medicine', 8, { 'class-1': 'Known Weaknesses', 'class-8': 'Defensive Stratagem' })
  assert.deepEqual(labelled(attack(k, 'sword'), /Known Weaknesses/).map(([, v]) => v), [1])
  for (const key of ['ac', 'save:reflex']) assert.deepEqual(labelled(lines(k, key), /Defensive/).map(([, v]) => v), [1], key)
  assert.ok(!stat(k, 'ac').lines.some((l) => /Defensive/.test(l.label)))
})

test('Flexible Studies trains an untrained skill for the day, never for good', async () => {
  const s = await investigator('Forensic Medicine', 5, { 'class-1': 'Flexible Studies' })
  assert.deepEqual(labelled(lines(s, 'skill:occultism'), /Flexible/), [['Flexible Studies', 7]])
  assert.deepEqual(labelled(lines(s, 'skill:society'), /Flexible/), [])
  assert.equal(stat(s, 'skill:occultism').rank, 0)
})

test('Underworld Investigator trains Underworld Lore', async () => {
  const s = await investigator('Forensic Medicine', 1, { 'class-1': 'Underworld Investigator' })
  assert.equal(stat(s, 'skill:lore:Underworld').rank, 1)
})

const WIZARD = { ancestry: 'Human', heritage: 'Versatile Human', background: 'Farmhand', class: 'Wizard' }
const multiclass = async (level) => {
  const s = choose(await open(), WIZARD)
  choose(s, { 'boosts-1': { ancestry: ['str', 'int'], background: ['str'], backgroundFree: ['con'], class: ['int'], free: ['str', 'dex', 'con', 'int'] } })
  s.apply({ type: 'setLevel', level })
  choose(s, { 'class-2': 'Investigator Dedication' })
  return s
}

test('Investigator Dedication gives On the Case, Society and another skill', async () => {
  const s = await multiclass(2)
  assert.equal(status(s, 'class-2'), 'ok')
  assert.ok(has(s, 'action:pursue-a-lead') && has(s, 'action:clue-in'))
  assert.ok(!has(s, 'classFeature:strategic-strike'))
  assert.equal(stat(s, 'skill:society').rank, 1)
  choose(s, { 'class-2#extraSkill': 'stealth' })
  assert.equal(stat(s, 'skill:stealth').rank, 1)
  assert.equal(s.view.slot('granted:class-2:trained'), null)
})

test('a character already trained in Society gets a second skill from the dedication', async () => {
  const s = choose(await open(), { ...WIZARD, background: 'Scholar' })
  choose(s, { 'boosts-1': { ancestry: ['str', 'int'], background: ['int'], backgroundFree: ['con'], class: ['int'], free: ['str', 'dex', 'con', 'int'] } })
  choose(s, { 'skills:class': ['society', 'occultism'] })
  s.apply({ type: 'setLevel', level: 2 })
  choose(s, { 'class-2': 'Investigator Dedication' })
  choose(s, { 'class-2#extraSkill': 'stealth', 'granted:class-2:trained': ['survival'] })
  assert.equal(stat(s, 'skill:survival').rank, 1)
})

test("Investigator's Stratagem gives Devise a Stratagem without Intelligence; Keen Recollection and Master Spotter", async () => {
  const s = await multiclass(12)
  choose(s, { 'class-4': "Investigator's Stratagem", 'class-6': 'Keen Recollection', 'class-12': 'Master Spotter (Investigator)' })
  give(s, { rapier: 'equipment:rapier' })
  assert.ok(has(s, 'action:devise-a-stratagem'))
  assert.deepEqual(labelled(attack(s, 'rapier'), /Devise/), [])
  assert.deepEqual(labelled(damage(s, 'rapier'), /Strategic/), [])
  assert.equal(labelled(lines(s, 'skill:occultism'), /Keen/)[0][1], 12)
  assert.equal(labelled(lines(s, 'skill:occultism'), /Skill Stratagem/).length, 1)
  // Perception Mastery isn't the wizard's: expert at 11, master only from the feat.
  assert.equal(stat(s, 'perception').rank, 3)
})

test('Basic and Advanced Deduction give investigator feats, Advanced at half your level and more than once', async () => {
  const s = await multiclass(12)
  choose(s, { 'class-4': 'Basic Deduction' })
  const basic = s.view.choice('granted:class-4').options.map((o) => o.name)
  assert.ok(basic.includes('Known Weaknesses') && basic.includes('Solid Lead'))
  assert.ok(!basic.includes('Lie Detector'))
  choose(s, { 'class-6': 'Advanced Deduction', 'class-12': 'Advanced Deduction' })
  assert.deepEqual(s.view.plan.filter((x) => x.label === 'Advanced Deduction feat').map((x) => x.id), ['granted:class-6:feat', 'granted:class-12:feat'])
  assert.equal(option(s, 'granted:class-6:feat', 'Lie Detector').status, 'high') // investigator level 3
  assert.notEqual(option(s, 'granted:class-12:feat', 'Thorough Research').status, 'high')
  assert.equal(value(s, 'hp') > 0, true)
})

test('prerequisites that name a methodology are checked', async () => {
  for (const [method, expected] of [['Forensic Medicine', 'ok'], ['Interrogation', 'unmet']]) {
    const s = await investigator(method, 4)
    assert.equal(option(s, 'class-4', "Scalpel's Point").status, expected, method)
  }
})

test("every investigator feat's prerequisites are read", async () => {
  const { book } = (await open()).view
  const unread = book.list('feat').filter((e) => e.system.traits?.value?.includes('investigator'))
    .flatMap((e) => (e.system.prerequisites?.value || []).filter((p) => JSON.stringify(prerequisiteOf(book, p.value)).includes('unread:') && !p.value.includes('Red Mantis')).map((p) => `${e.name}: ${p.value}`))
  assert.deepEqual(unread, [])
})

test("two follow-ups, Skill Mastery among them, open another dedication; Deadly Casework adds to the skill stratagem", async () => {
  const s = await multiclass(10)
  choose(s, { 'class-4': 'Keen Recollection' })
  assert.equal(option(s, 'class-6', 'Barbarian Dedication').status, 'unmet')
  choose(s, { 'skill-increase-3': 'arcana', 'class-8': 'Skill Mastery' })
  assert.equal(status(s, 'class-8'), 'ok')
  assert.equal(option(s, 'class-10', 'Barbarian Dedication').status, 'ok')

  const d = await investigator('Forensic Medicine', 6, { 'class-6': 'Deadly Casework' })
  assert.equal(labelled(lines(d, 'perception'), /assassination|Deadly/i).length, 1)
})
