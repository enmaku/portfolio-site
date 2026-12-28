// The Witch beyond its ladder (Player Core pg. 178-193 and the Witch multiclass archetype): patrons and lessons, hexes, the
// familiar and what it knows, prepared casting, the class feats that add to a number or a choice, and the archetype.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, stat } from '../testing.js'
import { character } from '../ladders/ladder.js'

const KEY = 'class:witch'
const PATRON = 'granted:class:patron'
const HEX = 'class:hex-spells#hexSpell'
const witch = async (patron = 'the-resentment', level = 1, choices = {}) => {
  const s = await character({ class: 'Witch', key: 'int', choices: { [PATRON]: `classFeature:${patron}`, [HEX]: 'spell:phase-familiar' } })
  s.apply({ type: 'setLevel', level })
  return choose(s, choices)
}
const source = (s, key = KEY) => s.view.casting.find((c) => c.key === key)
const rank = (s, skill) => stat(s, `skill:${skill}`).rank
const focus = (s) => s.view.sheet.focus.spells.map((x) => x.name)
const names = (list = []) => list.map((x) => x.name)
const option = (s, slot, name) => s.view.choice(slot).options.find((o) => o.name === name)
const familiar = (s) => s.view.pets.find((p) => p.key === 'familiar')
const abilities = (s) => familiar(s).abilities.map(([name]) => name)
const today = (s) => familiar(s).choices.find((c) => c.key === 'abilities')

// Each patron's entry: tradition, skill, hex cantrip and the spell the familiar learns.
const PATRONS = [
  ['baba-yaga', 'occult', 'occultism', 'Spirit Object', 'Chilling Spray'],
  ['choir-politic', 'divine', 'society', 'Share Vision', 'Share Lore'],
  ['cobyslarni', 'occult', 'occultism', 'Information Overload', 'Déjà Vu'],
  ['devourer-of-decay', 'primal', 'nature', "Scrounger's Glee", 'Enfeeble'],
  ['faiths-flamekeeper', 'divine', 'religion', 'Stoke the Heart', 'Command'],
  ['mosquito-witch', 'primal', 'nature', 'Buzzing Bites', 'Pest Form'],
  ['paradox-of-opposites', 'divine', 'religion', 'Trade Death for Life', 'Sleep'],
  ['ripple-in-the-deep', 'primal', 'nature', 'Sting of the Sea', 'Grease'],
  ['silence-in-snow', 'primal', 'nature', 'Clinging Ice', 'Gust of Wind'],
  ['spinner-of-threads', 'occult', 'occultism', 'Nudge Fate', 'Sure Strike'],
  ['starless-shadow', 'occult', 'occultism', 'Shroud of Night', 'Fear'],
  ['the-inscribed-one', 'arcane', 'arcana', 'Discern Secrets', 'Runic Weapon'],
  ['the-resentment', 'occult', 'occultism', 'Evil Eye', 'Enfeeble'],
  ['the-unseen-broker', 'occult', 'occultism', 'Pact Broker', 'Command'],
  ['whisper-of-wings', 'primal', 'nature', 'Murmuration', 'Gentle Landing'],
  ['wilding-steward', 'primal', 'nature', 'Wilding Word', 'Summon Animal'],
]

test('all sixteen patrons give their tradition, skill, hex cantrip and familiar spell', async () => {
  for (const [patron, tradition, skill, hex, spell] of PATRONS) {
    const s = await witch(patron)
    if (s.view.choice(`${PATRON}#familiarSpell`)) choose(s, { [`${PATRON}#familiarSpell`]: spell })
    assert.equal(rank(s, skill), 1, `${patron}: ${skill}`)
    assert.equal(source(s).tradition, tradition, patron)
    assert.equal(s.view.sheet.focus.sources.witch.tradition, tradition, patron)
    assert.deepEqual(focus(s).sort(), [hex, 'Phase Familiar'].sort(), patron)
    assert.deepEqual(names(source(s).spellbook), [spell], patron)
    assert.ok(abilities(s).some((name) => name.startsWith('Familiar of ')), patron)
  }
})

test('prepared spells a day follow the Witch Spells per Day table, the 10th-rank slot from Patron’s Gift', async () => {
  const at = { 1: [2], 2: [3], 3: [3, 2], 5: [3, 3, 2], 10: [3, 3, 3, 3, 3], 15: [3, 3, 3, 3, 3, 3, 3, 2], 18: [3, 3, 3, 3, 3, 3, 3, 3, 3], 19: [3, 3, 3, 3, 3, 3, 3, 3, 3, 1], 20: [3, 3, 3, 3, 3, 3, 3, 3, 3, 1] }
  const s = await witch()
  for (const [level, slots] of Object.entries(at)) {
    s.apply({ type: 'setLevel', level: Number(level) })
    assert.deepEqual(Object.values(source(s).slots), slots, `level ${level}`)
    assert.equal(source(s).cantripSlots, 5)
  }
  choose(s, { 'class-20': 'Patron\'s Truth' })
  assert.equal(source(s).slots[10], 2)
})

test('the familiar starts with ten cantrips and five spells and learns two a level', async () => {
  const s = await witch('the-resentment', 2)
  const step = (level) => s.view.choice(`spells:${KEY}:${level}`)
  assert.deepEqual([step(1).cantrips, step(1).spells], [10, 5])
  assert.deepEqual([step(2).cantrips, step(2).spells], [0, 2])
})

test('a lesson gives its hex and teaches the familiar its spell, even off the tradition’s list', async () => {
  const s = await witch('the-resentment', 2, { 'class-2': 'Basic Lesson', 'granted:class-2': 'classFeature:lesson-of-life' })
  assert.ok(focus(s).includes('Life Boost'))
  assert.ok(names(source(s).spellbook).includes('Spirit Link'))
  s.apply({ type: 'prepare', source: KEY, spell: 'spell:spirit-link', rank: 1 })
  assert.deepEqual(source(s).issues.filter((i) => / not (in|on) /.test(i)), [])
  assert.equal(s.view.sheet.focus.pool, 2)
  choose(s, { 'granted:class-2': 'classFeature:lesson-of-elements' })
  choose(s, { 'granted:class-2#familiarSpell': 'Breathe Fire' })
  assert.ok(names(source(s).spellbook).includes('Breathe Fire'))
  assert.ok(!names(source(s).spellbook).includes('Spirit Link'))
})

test('Major Lesson can be taken again at 14th and 18th, and Hex Focus refills the pool', async () => {
  const s = await witch('the-resentment', 18, { 'class-10': 'Major Lesson', 'granted:class-10': 'classFeature:lesson-of-death' })
  assert.equal(option(s, 'class-12', 'Major Lesson').status, 'unmet')
  assert.equal(option(s, 'class-14', 'Major Lesson').status, 'ok')
  choose(s, { 'class-12': 'Hex Focus', 'class-14': 'Major Lesson', 'granted:class-14': 'classFeature:lesson-of-renewal', 'class-18': 'Major Lesson' })
  assert.equal(s.view.sheet.focus.pool, 3)
  s.apply({ type: 'useFocus', used: 3 })
  s.apply({ type: 'rest', kind: 'refocus' })
  assert.equal(s.view.sheet.focus.used, 0)
})

test('the familiar has two abilities more than usual, one the patron’s, and one more at 6th, 12th and 18th', async () => {
  const s = await witch()
  for (const [level, open] of [[1, 3], [6, 4], [12, 5], [18, 6]]) {
    s.apply({ type: 'setLevel', level })
    assert.equal(today(s).count, open, `level ${level}`)
  }
  choose(s, { 'class-2': 'Enhanced Familiar' })
  assert.equal(today(s).count, 8)
  choose(s, { 'class-8': 'Incredible Familiar' })
  assert.equal(today(s).count, 10)
})

test('feats that give the familiar an activity list it on the familiar', async () => {
  const s = await witch('the-resentment', 18, { 'class-8': 'Spirit Familiar (Witch)', 'class-14': "Patron's Presence", 'class-18': "Patron's Claim" })
  for (const name of ['Shed Spirit', "Patron's Presence", "Patron's Claim"]) assert.ok(abilities(s).includes(name), name)
  assert.ok(!abilities(s).includes('Stitching Strike'))
})

test('prerequisites that name a patron, a familiar or the witch’s feats are checked', async () => {
  const s = await witch('the-resentment', 20)
  assert.equal(option(s, 'class-8', 'Spirit Familiar (Witch)').status, 'ok')
  assert.equal(option(s, 'class-8', 'Stitched Familiar').status, 'unmet')
  assert.equal(option(s, 'class-2', 'Enhanced Familiar').status, 'ok')
  assert.equal(option(s, 'class-20', "Patron's Truth").status, 'ok')
  assert.equal(option(s, 'class-8', "Witch's Bottle").status, 'unmet')
  assert.equal(option(s, 'class-10', "Witch's Communion").status, 'unmet')
})

test('Witch’s Armaments gives an unarmed attack each time it is taken', async () => {
  const s = await witch('the-resentment', 6)
  choose(s, { 'class-2': "Witch's Armaments", 'class-4': "Witch's Armaments" })
  choose(s, { 'class-2#witchsArmaments': 'teeth', 'class-4#witchsArmaments': 'hair' })
  const strikes = s.view.sheet.strikes.map((x) => x.name)
  assert.ok(strikes.includes('Iron teeth') && strikes.includes('Living hair'), strikes.join())
  choose(s, { 'class-6': "Wild Witch's Armaments" })
  s.apply({ type: 'setLevel', level: 8 })
  assert.ok(s.view.sheet.strikes.some((x) => /quill/i.test(x.name)), s.view.sheet.strikes.map((x) => x.name).join())
})

test('Cauldron counts its formulas and temporary items, and Double, Double doubles them', async () => {
  const s = await witch('the-resentment', 2, { 'class-2': 'Cauldron' })
  const items = () => s.view.sheet.crafting.find((c) => c.slug === 'cauldron').maxSlots
  assert.equal(s.view.sheet.formulas, 4)
  assert.equal(items(), 1)
  s.apply({ type: 'setLevel', level: 15 })
  assert.equal(s.view.sheet.formulas, 4 + 6)
  assert.equal(items(), 2)
  choose(s, { 'class-10': 'Double, Double' })
  assert.equal(items(), 4)
})

test('Cantrip Expansion, Rites of Convocation and Rites of Transfiguration change what can be prepared', async () => {
  const s = await witch('the-resentment', 14, { 'class-2': 'Cantrip Expansion', 'class-4': 'Rites of Convocation', 'class-14': 'Rites of Transfiguration' })
  assert.equal(source(s).cantripSlots, 7)
  choose(s, { 'class-4#summonSpell': 'Summon Fey' })
  assert.ok(names(source(s).spellbook).includes('Summon Fey'))
  assert.ok(names(source(s).spellbook).includes('Cursed Metamorphosis'))
  s.apply({ type: 'prepare', source: KEY, spell: 'spell:cursed-metamorphosis', rank: 6 })
  assert.deepEqual(source(s).issues.filter((i) => / not (in|on) /.test(i)), [])
})

const FIGHTER = { ancestry: 'Human', heritage: 'Versatile Human', background: 'Farmhand', class: 'Fighter', 'class#fighterSkill': 'Acrobatics' }
const multiclass = async (level, patron = 'the-inscribed-one', choices = {}) => {
  const s = choose(await open(), FIGHTER)
  choose(s, { 'boosts-1': { ancestry: ['str', 'int'], background: ['str'], backgroundFree: ['con'], class: ['str'], free: ['int', 'dex', 'con', 'str'] } })
  s.apply({ type: 'setLevel', level })
  return choose(s, { 'class-2': 'Witch Dedication', 'granted:class-2': `classFeature:${patron}`, ...choices })
}
const ARCHETYPE = 'archetype:witch'

test('Witch Dedication gives the patron’s skill, a plain familiar and one cantrip a day, but no hex', async () => {
  const s = await multiclass(2)
  assert.equal(rank(s, 'arcana'), 1)
  assert.deepEqual(focus(s), [])
  assert.equal(today(s).count, 2)
  assert.ok(!abilities(s).some((name) => name.startsWith('Familiar of ')))
  const caster = source(s, ARCHETYPE)
  assert.deepEqual([caster.tradition, caster.ability, caster.cantripSlots, caster.ranks, caster.spellbook], ['arcane', 'int', 1, [], []])
  assert.equal(s.view.choice(`spells:${ARCHETYPE}:2`).cantrips, 2)
})

test('Basic, Expert and Master Witch Spellcasting and Patron’s Breadth, with the patron’s skill to reach them', async () => {
  const s = await multiclass(18, 'the-inscribed-one', { 'class-4': 'Basic Witch Spellcasting', 'class-8': "Patron's Breadth" })
  assert.equal(option(s, 'class-12', 'Expert Witch Spellcasting').status, 'unmet')
  choose(s, { 'skill-increase-3': 'arcana', 'skill-increase-7': 'arcana', 'skill-increase-15': 'arcana' })
  assert.equal(option(s, 'class-12', 'Expert Witch Spellcasting').status, 'ok')
  choose(s, { 'class-12': 'Expert Witch Spellcasting' })
  assert.equal(option(s, 'class-18', 'Master Witch Spellcasting').status, 'ok')
  choose(s, { 'class-18': 'Master Witch Spellcasting' })
  assert.deepEqual(Object.values(source(s, ARCHETYPE).slots), [2, 2, 2, 2, 2, 1, 1])
  assert.equal(s.view.choice(`spells:${ARCHETYPE}:6`).spells, 2)
})

test('Basic and Advanced Witchcraft give witch feats and a third familiar ability', async () => {
  const s = await multiclass(8, 'the-resentment', { 'class-4': 'Basic Witchcraft', 'granted:class-4': 'Cauldron' })
  assert.equal(today(s).count, 3)
  choose(s, { 'class-6': 'Advanced Witchcraft' })
  const slot = 'granted:class-6:feat'
  assert.equal(option(s, slot, "Familiar's Language").status, 'ok')
  assert.equal(option(s, slot, "Witch's Charge").status, 'high') // witch level 3
})

test('a lesson taken through Basic Witchcraft gives its hex and teaches the familiar; the patron teaches nothing', async () => {
  const s = await multiclass(4, 'the-resentment', { 'class-4': 'Basic Witchcraft', 'granted:class-4': 'Basic Lesson', 'granted:granted:class-4': 'classFeature:lesson-of-life' })
  assert.deepEqual(focus(s), ['Life Boost'])
  assert.equal(s.view.sheet.focus.pool, 1)
  assert.deepEqual(names(source(s, ARCHETYPE).spellbook), ['Spirit Link'])
})
