// The Fighter beyond its ladder (Player Core pg. 136 and pg. 219, critical specialization pg. 283): Strikes, Combat
// Flexibility, the multiclass archetype and the class feats' prerequisites.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, give, value, stat, status } from '../testing.js'
import { character } from '../ladders/ladder.js'
import { prerequisiteOf } from '../prerequisites/parse.js'

const MASTERY = { 'class:fighter-weapon-mastery#fighterWeaponMastery': 'Sword', 'class:weapon-legend#weaponLegend': 'Sword' }
const fighter = async (level) => {
  const s = await character({ class: 'Fighter', key: 'str', choices: MASTERY })
  s.apply({ type: 'setLevel', level })
  return give(s, { sword: 'equipment:longsword', bow: 'equipment:longbow' })
}
const strike = (s, uid) => s.view.sheet.strikes.find((x) => x.uid === uid)
const attack = (s, uid) => value(s, strike(s, uid).attack)
const bonus = (s, uid) => value(s, strike(s, uid).damage)
const critical = (s, uid) => stat(s, strike(s, uid).damage).situational?.find((m) => m.label.startsWith('Critical specialization'))?.label

test('weapon mastery and legend change the Strikes of the chosen group', async () => {
  // Str 4 at 5 and level 5: master 6 + 5 for the sword, expert 4 + 5 for the bow (Dex 2).
  const five = await fighter(5)
  assert.equal(attack(five, 'sword'), 4 + 11)
  assert.equal(attack(five, 'bow'), 2 + 9)
  assert.equal(bonus(five, 'sword'), 4) // Str only: Weapon Specialization comes at 7
  // Level 7: Weapon Specialization is 2 expert, 3 master, 4 legendary.
  const seven = await fighter(7)
  assert.equal(bonus(seven, 'sword'), 4 + 3)
  // Level 15: Str 5, legendary sword with Greater Weapon Specialization (twice 4).
  const fifteen = await fighter(15)
  assert.equal(attack(fifteen, 'sword'), 5 + 8 + 15)
  assert.equal(bonus(fifteen, 'sword'), 5 + 8)
  assert.equal(attack(fifteen, 'bow'), 4 + 6 + 15) // Dex 4, master
})

test('the fighter has critical specialization with mastered weapons of the group, then with every mastered weapon', async () => {
  const one = await fighter(1)
  assert.equal(critical(one, 'sword'), undefined)
  const five = await fighter(5)
  assert.match(critical(five, 'sword'), /^Critical specialization \(sword\): .*off-guard/i)
  assert.equal(critical(five, 'bow'), undefined)
  const fifteen = await fighter(15)
  assert.match(critical(fifteen, 'bow'), /^Critical specialization \(bow\): /)
})

const daily = (s) => s.view.plan.filter((x) => x.id.startsWith('daily:'))
const options = (s, slot) => s.view.choice(slot).options
const option = (s, slot, name) => options(s, slot).find((o) => o.name === name)

test('Combat Flexibility gives one daily fighter feat, Improved two and Ultimate three', async () => {
  const s = await fighter(8)
  assert.deepEqual(daily(s), [])
  s.apply({ type: 'setLevel', level: 9 })
  assert.deepEqual(daily(s).map((x) => [x.id, x.level, x.label, x.status]), [['daily:combat-flexibility', 9, 'Daily feat', 'todo']])
  assert.equal(option(s, 'daily:combat-flexibility', 'Certain Strike').status, 'high') // level 10, over the cap of 8
  assert.equal(option(s, 'daily:combat-flexibility', 'Blind-Fight').status, 'ok') // master in Perception at 7
  s.apply({ type: 'setLevel', level: 15 })
  assert.deepEqual(daily(s).map((x) => x.id), ['daily:combat-flexibility', 'daily:improved-flexibility'])
  assert.equal(option(s, 'daily:improved-flexibility', 'Certain Strike').status, 'ok')
  s.apply({ type: 'setLevel', level: 20 })
  choose(s, { 'class-20': 'Ultimate Flexibility' })
  assert.deepEqual(daily(s).map((x) => x.id), ['daily:combat-flexibility', 'daily:improved-flexibility', 'daily:ultimate-flexibility'])
})

test("a daily feat can't be one already had, and the first can meet the second's prerequisites, but no permanent feat's", async () => {
  const s = await fighter(16)
  choose(s, { 'class-1': 'Vicious Swing', 'daily:combat-flexibility': 'Slam Down' })
  assert.equal(option(s, 'daily:improved-flexibility', 'Vicious Swing').status, 'taken')
  assert.equal(option(s, 'daily:improved-flexibility', 'Slam Down').status, 'taken')
  assert.equal(option(s, 'daily:improved-flexibility', 'Crashing Slam').status, 'ok')
  assert.equal(option(s, 'daily:combat-flexibility', 'Crashing Slam').status, 'high')
  assert.equal(option(s, 'class-16', 'Crashing Slam').status, 'unmet')
  // Taken for good later, it is the daily pick that is one too many.
  choose(s, { 'class-4': 'Slam Down' })
  assert.equal(status(s, 'class-4'), 'ok')
  assert.equal(status(s, 'daily:combat-flexibility'), 'unmet')
})

const WIZARD = { ancestry: 'Human', heritage: 'Versatile Human', background: 'Farmhand', class: 'Wizard' }
const multiclass = async (level) => {
  const s = choose(await open(), WIZARD)
  choose(s, { 'boosts-1': { ancestry: ['str', 'int'], background: ['str'], backgroundFree: ['dex'], class: ['int'], free: ['str', 'dex', 'con', 'int'] } })
  s.apply({ type: 'setLevel', level })
  return choose(s, { 'class-2': 'Fighter Dedication', 'class-2#attribute': 'str' })
}

test('Fighter Dedication trains martial weapons, a skill and the fighter class DC', async () => {
  const s = await character({ class: 'Wizard', key: 'int' })
  s.apply({ type: 'setLevel', level: 2 })
  assert.equal(option(s, 'class-2', 'Fighter Dedication').status, 'unmet') // Str +1 and Dex +2 at best

  const w = await multiclass(2)
  choose(w, { 'class-2#skill': 'acrobatics' })
  assert.equal(status(w, 'class-2'), 'ok')
  assert.equal(stat(w, 'skill:acrobatics').rank, 1)
  assert.equal(w.view.sheet.proficiencies.attacks.martial, 1)
  assert.equal(w.view.sheet.proficiencies.attacks.simple, 1)
  assert.equal(w.view.rankWith('equipment:longsword').rank, 1)
})

test('trained in Acrobatics and Athletics already, Fighter Dedication trains a skill of your choice', async () => {
  const w = await multiclass(2)
  assert.equal(w.view.slot('class-2#otherSkill'), null)
  choose(w, { 'skills:class': ['acrobatics'] }) // Farmhand trains Athletics
  assert.equal(w.view.slot('class-2#skill'), null)
  choose(w, { 'class-2#otherSkill': 'stealth' })
  assert.equal(stat(w, 'skill:stealth').rank, 1)
})

test('no second dedication before two more feats of the first, and none of your own class', async () => {
  const w = await multiclass(8)
  assert.equal(option(w, 'class-4', 'Rogue Dedication').status, 'unmet')
  assert.match(option(w, 'class-4', 'Rogue Dedication').why, /Finish Fighter Dedication first/)
  choose(w, { 'class-4': 'Basic Maneuver', 'class-6': 'Advanced Maneuver' })
  assert.equal(option(w, 'class-6', 'Rogue Dedication').status, 'unmet')
  assert.notEqual(option(w, 'class-8', 'Rogue Dedication').why, option(w, 'class-4', 'Rogue Dedication').why)
  assert.equal(option(w, 'class-8', 'Wizard Dedication').status, 'unmet')
  assert.match(option(w, 'class-8', 'Wizard Dedication').why, /already a Wizard/)
})

test('Basic and Advanced Maneuver give fighter feats, Advanced at half your level', async () => {
  const s = await multiclass(12)
  choose(s, { 'class-4': 'Basic Maneuver' })
  const basic = options(s, 'granted:class-4').map((o) => o.name)
  assert.ok(basic.includes('Reactive Shield') && basic.includes('Aggressive Block'))
  assert.ok(!basic.includes('Slam Down'))
  choose(s, { 'class-6': 'Advanced Maneuver', 'class-12': 'Advanced Maneuver' })
  assert.deepEqual(s.view.plan.filter((x) => x.label === 'Advanced Maneuver feat').map((x) => x.id), ['granted:class-6:feat', 'granted:class-12:feat'])
  assert.equal(option(s, 'granted:class-6:feat', 'Slam Down').status, 'high') // fighter level 3
  assert.equal(option(s, 'granted:class-12:feat', 'Disarming Stance').status, 'ok') // level 6, with Athletics
  choose(s, { 'granted:class-12:feat': 'Slam Down' })
  assert.equal(status(s, 'granted:class-12:feat'), 'ok')
})

test("the archetype's Resiliency, Reactive Strike and weapon training work", async () => {
  const s = await multiclass(12)
  const before = value(s, 'hp')
  choose(s, { 'class-4': 'Fighter Resiliency' })
  assert.equal(value(s, 'hp'), before + 6) // 3 for each of the dedication and itself
  choose(s, { 'class-6': 'Reactive Striker' })
  assert.equal(value(s, 'hp'), before + 9)
  assert.ok(s.view.sheet.entries.some((e) => e.entry.name === 'Reactive Strike'))
  choose(s, { 'class-12': 'Diverse Weapon Expert' })
  const { attacks } = s.view.sheet.proficiencies
  assert.deepEqual([attacks.simple, attacks.martial, attacks.advanced], [2, 2, 1])
})

test("every fighter feat's prerequisites are read", async () => {
  const { book } = (await open()).view
  const unread = book.list('feat').filter((e) => e.system.traits?.value?.includes('fighter'))
    .flatMap((e) => (e.system.prerequisites?.value || []).filter((p) => JSON.stringify(prerequisiteOf(book, p.value)).includes('unread:')).map((p) => `${e.name}: ${p.value}`))
  assert.deepEqual(unread, [])
})
