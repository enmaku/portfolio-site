// Published prerequisite texts read as predicates, on the committed bundle.
import test, { before } from 'node:test'
import assert from 'node:assert/strict'
import { loadBundleFromDisk } from '../../editor/rules/bundleFromDisk.js'
import { rulebookOf } from '../rulebook.js'
import { prerequisiteOf } from './parse.js'

let book
before(async () => { book = rulebookOf(await loadBundleFromDisk()) })
const read = (text) => prerequisiteOf(book, text)
const rank = (key, n) => ({ gte: [`${key}:rank`, n] })

test('a rank in a skill, a Lore, a save, Perception or a kind of gear', () => {
  assert.deepEqual(read('trained in Athletics').predicate, rank('skill:athletics', 1))
  assert.deepEqual(read('legendary Stealth').predicate, rank('skill:stealth', 4))
  assert.deepEqual(read('master at Deception').predicate, rank('skill:deception', 3))
  assert.deepEqual(read('expert in Warfare Lore').predicate, rank('skill:lore:Warfare', 2))
  assert.deepEqual(read('master in Perception').predicate, rank('perception', 3))
  assert.deepEqual(read('expert in Fortitude saves').predicate, rank('save:fortitude', 2))
  assert.deepEqual(read('trained in light armor and simple weapons').predicate, { and: [rank('proficiency:light', 1), rank('proficiency:simple', 1)] })
})

test('lists of skills keep their "and" and "or"', () => {
  assert.deepEqual(read('expert in Acrobatics and Deception').predicate, { and: [rank('skill:acrobatics', 2), rank('skill:deception', 2)] })
  assert.deepEqual(read('trained in Society, and Thievery').predicate, { and: [rank('skill:society', 1), rank('skill:thievery', 1)] })
  assert.deepEqual(read('trained in Alcohol Lore, Cooking Lore, or Crafting').predicate, { or: [rank('skill:lore:Alcohol', 1), rank('skill:lore:Cooking', 1), rank('skill:crafting', 1)] })
  assert.deepEqual(read('trained in martial weapons and either Diplomacy or Intimidation').predicate, { and: [rank('proficiency:martial', 1), { or: [rank('skill:diplomacy', 1), rank('skill:intimidation', 1)] }] })
  assert.deepEqual(read('Master in Arcana, Nature, Occultism or Religion').predicate.or.length, 4)
})

test('an attribute modifier', () => {
  assert.deepEqual(read('Strength +2').predicate, { gte: ['attribute:str', 2] })
  assert.deepEqual(read('Strength or Dexterity +2').predicate, { or: [{ gte: ['attribute:str', 2] }, { gte: ['attribute:dex', 2] }] })
  assert.deepEqual(read('Intelligence +2 or Charisma +2').predicate, { or: [{ gte: ['attribute:int', 2] }, { gte: ['attribute:cha', 2] }] })
})

test('the name of a feat, class feature or heritage, however its kind is written', () => {
  assert.deepEqual(read('Battle Medicine').predicate, 'feat:battle-medicine')
  assert.deepEqual(read('battle medicine').predicate, 'feat:battle-medicine')
  assert.deepEqual(read('maestro muse').predicate, 'feature:maestro')
  assert.deepEqual(read('cosmos or flames mystery').predicate, { or: ['feature:cosmos', 'feature:flames'] })
  assert.deepEqual(read('abyssal or carcharodon merfolk heritage').predicate, { or: ['heritage:abyssal-merfolk', 'heritage:carcharodon-merfolk'] })
  assert.deepEqual(read('Mature Animal Companion').predicate, { or: ['feat:mature-animal-companion-druid', 'feat:mature-animal-companion-ranger'] })
  assert.deepEqual(read('Reach Spell or Widen Spell').predicate, { or: ['feat:reach-spell', 'feat:widen-spell'] })
  assert.deepEqual(read('leaf order or Untamed Form').predicate, { or: ['feature:leaf-order', 'feat:untamed-form'] })
})

test('a name that only a spell, an item or an ungranted action has isn\'t taken for something the character has', () => {
  assert.equal(read('fireball').category, 'unparsed')
  assert.deepEqual(read('lay on hands').predicate, 'focus-spell:lay-on-hands') // a devotion spell the character has, not the spell's name
  assert.deepEqual(read('Call Companion').predicate, 'action:call-companion') // Beastmaster Dedication grants it
  assert.deepEqual(read('unholy').predicate, 'self:trait:unholy')
})

test('a text that says "not" is never split at its "or"', () => {
  assert.deepEqual(read('You are not sanctified with the holy or unholy trait').predicate, { nor: ['self:trait:holy', 'self:trait:unholy'] })
  assert.deepEqual(read("You aren't unholy").predicate, { not: 'self:trait:unholy' })
  assert.equal(read('You are not immune to diseases or poisons').category, 'unparsed')
})

test('an unreadable part leaves the readable one working and the whole never passes by itself', () => {
  const p = read('Angelkin, Lawbringer, Musetouched, or another lineage feat associated with celestials')
  assert.equal(p.category, 'partly parsed')
  assert.deepEqual(p.predicate.or.slice(0, 3), ['feat:angelkin', 'feat:lawbringer', 'feat:musetouched'])
  assert.match(p.predicate.or[3], /^unread:/)
  assert.deepEqual(read('member of the Red Mantis assassins'), { text: 'member of the Red Mantis assassins', category: 'unparsed', predicate: 'unread:member of the Red Mantis assassins' })
  assert.equal(read('master in Arcana, Nature, Occultism, or Religion, depending on deity').category, 'unparsed')
})

test('a bracket names the class the feat belongs to, or the choice made inside it', () => {
  assert.equal(read('Opening Stance (Fighter)').predicate, 'feat:opening-stance')
  assert.equal(read('Iruxi Armaments (Claws)').predicate, 'chosen:feat:iruxi-armaments:claw')
  assert.deepEqual(read('Animal Companion').predicate, { or: ['feat:animal-companion', 'feat:animal-companion-ranger'] })
})

test('a kind instead of a name', () => {
  assert.ok(read('any oracle mystery').predicate.or.includes('feature:cosmos'))
  const but = read('any heritage except mitflit').predicate.or
  assert.ok(but.includes('heritage:grimple-gremlin') && !but.includes('heritage:mitflit-gremlin'))
  assert.match(read('an animal companion').predicate.or.at(-1), /^unread:/, 'it may come from somewhere the engine doesn\'t see')
  assert.equal(read('at least one arcane or occult innate spell gained from a gnome heritage or gnome ancestry feat').category, 'unparsed')
})
