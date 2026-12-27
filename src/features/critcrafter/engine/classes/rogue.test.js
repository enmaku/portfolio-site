// The Rogue beyond its ladder (Player Core, "Rogue" and "Rogue" multiclass archetype; Advanced Player's Guide for the
// Eldritch Trickster): rackets, sneak attack, Strikes, the archetype and the class feats' prerequisites.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, give, value, stat, status } from '../testing.js'
import { character } from '../ladders/ladder.js'
import { prerequisiteOf } from '../prerequisites/parse.js'

const RACKET = 'granted:class:rogues-racket'
const WEAPONS = { dagger: 'equipment:dagger', rapier: 'equipment:rapier', sword: 'equipment:longsword', club: 'equipment:club', maul: 'equipment:maul', bow: 'equipment:shortbow' }
const rogue = async (racket, level = 1, key = 'dex') => {
  const s = await character({ class: 'Rogue', key, choices: { [RACKET]: racket } })
  s.apply({ type: 'setLevel', level })
  return give(s, WEAPONS)
}
const strike = (s, uid) => s.view.sheet.strikes.find((x) => x.uid === uid)
const damage = (s, uid) => stat(s, strike(s, uid).damage)
const sneak = (s, uid) => (damage(s, uid).situational || []).map((m) => m.label).find((l) => l.startsWith('Sneak Attack'))
const critical = (s, uid) => damage(s, uid).situational?.some((m) => m.label.startsWith('Critical specialization'))
const option = (s, slot, name) => s.view.choice(slot).options.find((o) => o.name === name)

test('sneak attack dice grow at 5, 11 and 17, with agile, finesse and ranged weapons only', async () => {
  for (const [level, dice] of [[1, 1], [5, 2], [11, 3], [17, 4]]) {
    const s = await rogue('Thief', level)
    for (const uid of ['dagger', 'rapier', 'bow']) assert.equal(sneak(s, uid), `Sneak Attack: ${dice}d6`, `${uid} at ${level}`)
    for (const uid of ['sword', 'club', 'maul']) assert.equal(sneak(s, uid), undefined, `${uid} at ${level}`)
  }
})

test("a thief adds Dexterity to a finesse weapon's damage", async () => {
  const s = await rogue('Thief')
  assert.equal(damage(s, 'rapier').value, 4)
  assert.equal(damage(s, 'sword').value, 1) // Strength
  assert.equal(stat(s, 'skill:thievery').rank, 1)
})

test('a ruffian can put Strength first, wears medium armor, and sneak attacks with any modest weapon', async () => {
  const s = await rogue('Ruffian', 1, 'str')
  assert.equal(s.view.sheet.attributes.str.modifier, 4)
  assert.equal(value(s, 'class-dc'), 10 + 4 + 3)
  assert.equal(stat(s, 'skill:intimidation').rank, 1)
  assert.equal(s.view.sheet.proficiencies.defenses.medium, 1)
  // Simple up to a d8, martial up to a d6.
  for (const uid of ['dagger', 'club', 'rapier']) assert.ok(sneak(s, uid), uid)
  for (const uid of ['sword', 'maul']) assert.equal(sneak(s, uid), undefined, uid)
  assert.equal(critical(s, 'club'), true)
  assert.equal(critical(s, 'sword'), false)
  for (const [level, rank] of [[13, 2], [19, 3]]) {
    s.apply({ type: 'setLevel', level })
    assert.equal(s.view.sheet.proficiencies.defenses.medium, rank, `medium at ${level}`)
  }
})

test('weapon tricks gives critical specialization with agile and finesse weapons from 5', async () => {
  const s = await rogue('Thief', 4)
  assert.equal(critical(s, 'rapier'), false)
  s.apply({ type: 'setLevel', level: 5 })
  assert.equal(critical(s, 'rapier'), true)
  assert.equal(critical(s, 'sword'), false)
  assert.match(damage(s, 'rapier').situational.map((m) => m.label).join('\n'), /Critical specialization \(sword, against an off-guard target\): /)
})

test('a scoundrel and a mastermind have their key attributes and skills', async () => {
  const s = await rogue('Scoundrel', 1, 'cha')
  assert.equal(value(s, 'class-dc'), 10 + 4 + 3)
  for (const id of ['deception', 'diplomacy']) assert.equal(stat(s, `skill:${id}`).rank, 1, id)
  const m = await rogue('Mastermind', 1, 'int')
  choose(m, { [`${RACKET}#mastermind`]: 'Occultism' })
  assert.equal(value(m, 'class-dc'), 10 + 4 + 3)
  for (const id of ['society', 'occultism']) assert.equal(stat(m, `skill:${id}`).rank, 1, id)
})

test("an eldritch trickster gets a spellcasting dedication at 1st level, and may key on its attribute only", async () => {
  const s = await rogue('Eldritch Trickster', 1, 'int')
  const slot = s.view.plan.find((x) => x.id === `granted:${RACKET}`)
  choose(s, { [slot.id]: 'Wizard Dedication' })
  assert.equal(status(s, slot.id), 'ok')
  assert.ok(s.view.sheet.entries.some((e) => e.entry.name === 'Wizard Dedication'))
  const keys = s.view.choice('boosts-1').groups.find((g) => g.key === 'class').options
  assert.deepEqual([...keys].sort(), ['dex', 'int'])
  assert.equal(value(s, 'class-dc'), 10 + 4 + 3)
  // It counts as a dedication taken.
  s.apply({ type: 'setLevel', level: 2 })
  assert.equal(option(s, 'class-2', 'Fighter Dedication').status, 'unmet')
})

test('rogue feats of a racket ask for that racket', async () => {
  const s = await rogue('Thief', 10)
  assert.equal(option(s, 'class-2', 'Unbalancing Blow').status, 'ok')
  assert.equal(option(s, 'class-2', 'Brutal Beating').status, 'unmet')
  assert.equal(option(s, 'class-10', 'Precise Debilitations').status, 'ok')
  assert.equal(option(s, 'class-10', 'Vicious Debilitations').status, 'unmet')
  assert.equal(option(s, 'class-8', 'Sly Striker').status, 'ok')
})

const fighter = async (level, choices = {}) => {
  const s = await character({ class: 'Fighter', key: 'dex' })
  s.apply({ type: 'setLevel', level })
  return choose(give(s, WEAPONS), { 'class-2': 'Rogue Dedication', ...choices })
}

test('Rogue Dedication: light armor, two skills, a skill feat, surprise attack and rogue class DC', async () => {
  const s = await fighter(2)
  assert.equal(status(s, 'class-2'), 'ok')
  choose(s, { 'class-2#skill': 'Stealth', 'class-2#otherSkill': 'deception' })
  assert.equal(s.view.slot('class-2#replacementSkill'), null)
  for (const id of ['stealth', 'deception']) assert.equal(stat(s, `skill:${id}`).rank, 1, id)
  assert.ok(s.view.sheet.entries.some((e) => e.entry.name === 'Surprise Attack'))
  assert.ok(s.view.plan.some((x) => x.id === 'granted:class-2' || x.id === 'granted:class-2:skillFeat'))
  assert.equal(stat(s, 'class-dc:rogue').value, 10 + 4 + 2 + 2)
})

test('trained in Stealth and Thievery already, Rogue Dedication trains one other skill', async () => {
  const s = await character({ class: 'Fighter', key: 'dex' })
  choose(s, { 'skills:class': ['stealth', 'thievery'] })
  s.apply({ type: 'setLevel', level: 2 })
  choose(s, { 'class-2': 'Rogue Dedication' })
  assert.equal(s.view.slot('class-2#skill'), null)
  choose(s, { 'class-2#replacementSkill': 'society', 'class-2#otherSkill': 'deception' })
  for (const id of ['deception', 'society']) assert.equal(stat(s, `skill:${id}`).rank, 1, id)
})

test("the archetype's feats: a rogue feat, a later one at half level, sneak attack, Uncanny Dodge and Evasiveness", async () => {
  const s = await fighter(12, { 'class-4': 'Basic Trickery' })
  assert.ok(s.view.choice('granted:class-4').options.some((o) => o.name === 'Twin Feint'))
  choose(s, { 'class-6': 'Sneak Attacker' })
  assert.equal(sneak(s, 'dagger'), 'Sneak Attack: 1d6')
  s.apply({ type: 'setLevel', level: 4 })
  s.apply({ type: 'setLevel', level: 12 })
  choose(s, { 'class-8': 'Advanced Trickery', 'class-10': 'Uncanny Dodge', 'class-12': 'Evasiveness' })
  assert.equal(option(s, 'granted:class-8:feat', 'Mug').status, 'ok') // level 4, at half of 12
  assert.equal(option(s, 'granted:class-8:feat', 'Sly Striker').status, 'high')
  assert.ok(s.view.sheet.entries.some((e) => e.entry.name === 'Deny Advantage'))
  assert.equal(stat(s, 'save:reflex').rank, 3)
})

test("Sneak Attacker is 1d4 until 6th level", async () => {
  const s = await fighter(4, { 'class-4': 'Sneak Attacker' })
  assert.equal(sneak(s, 'dagger'), 'Sneak Attack: 1d4')
})

test('Skill Mastery raises one skill to master and another to expert, with a skill feat', async () => {
  const s = await fighter(8, { 'class-8': 'Skill Mastery' })
  choose(s, { 'skill-increase-3': 'athletics' })
  choose(s, { 'class-8#skillMaster': 'athletics' })
  choose(s, { 'class-8#skillExpert': s.view.choice('class-8#skillExpert').options.find((o) => o.id === 'acrobatics').id })
  assert.equal(stat(s, 'skill:athletics').rank, 3)
  assert.equal(stat(s, 'skill:acrobatics').rank, 2)
  // Expert to master and trained to expert: a skill already there isn't offered.
  assert.notEqual(s.view.choice('class-8#skillExpert').options.find((o) => o.id === 'thievery')?.why, '')
  const master = s.view.choice('class-8#skillMaster').options
  assert.equal(master.find((o) => o.id === 'athletics').why, '')
  assert.ok(s.view.plan.some((x) => x.id === 'granted:class-8'))
})

test("sneak attack dice prerequisites count the dice", async () => {
  const s = await rogue('Thief', 6)
  assert.equal(option(s, 'class-6', 'Analyze Weakness').status, 'ok')
  const f = await fighter(10, { 'class-4': 'Sneak Attacker', 'class-6': 'Basic Trickery' })
  assert.equal(option(f, 'class-8', 'Advanced Trickery').status, 'ok')
  choose(f, { 'class-8': 'Advanced Trickery' })
  assert.equal(option(f, 'granted:class-8:feat', 'Analyze Weakness').status, 'high')
  f.apply({ type: 'setLevel', level: 12 })
  choose(f, { 'class-12': 'Advanced Trickery' })
  assert.equal(option(f, 'granted:class-12:feat', 'Analyze Weakness').status, 'unmet') // one die of the two
})

test("every rogue feat's prerequisites are read", async () => {
  const { book } = (await open()).view
  const unread = book.list('feat').filter((e) => e.system.traits?.value?.includes('rogue'))
    .flatMap((e) => (e.system.prerequisites?.value || []).filter((p) => JSON.stringify(prerequisiteOf(book, p.value)).includes('unread:')).map((p) => `${e.name}: ${p.value}`))
  assert.deepEqual(unread, [])
})
