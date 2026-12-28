// When a bonus applies, worded from predicates the Rules bundle really holds (#1034).
import test from 'node:test'
import assert from 'node:assert/strict'
import { whenText } from './when.js'
import { Options } from '../rules/predicate.js'

const said = (...predicate) => whenText(predicate, new Options())

test('a feat or item named by its option is one you are using', () => {
  assert.equal(said('charmed-life'), 'with Charmed Life')
  assert.equal(said('clandestine-cloak'), 'with Clandestine Cloak')
  assert.equal(said('dual-handed-assault'), 'with Dual-Handed Assault')
  assert.equal(said('commanders-banner'), "with Commander's Banner")
})

test('states and circumstances are worded as sentences', () => {
  assert.equal(said('coloration-matches'), 'while your coloration matches your surroundings')
  assert.equal(said('marked-for-death'), 'against your mark for death')
  assert.equal(said('alchemist-goggles-failure'), 'after failing to hit with an alchemical bomb')
  assert.equal(said('member-of-your-faith'), 'with members of your faith')
  assert.equal(said('playing'), 'while playing your instrument')
  assert.equal(said('finisher'), 'on a finisher')
  assert.equal(said({ or: ['trap', 'hazard'] }), 'against traps or hazards')
  assert.equal(said({ or: ['death', 'void'] }), 'against death or void effects')
})

test('families of options share their wording', () => {
  assert.equal(said('divine-spark:gleaming-blade'), 'while your divine spark is in Gleaming Blade')
  assert.equal(said('implement:regalia:equipped'), 'while holding your regalia')
  assert.equal(said('armor-innovation:power-suit'), 'in your power suit')
  assert.equal(said('lethal-result:critical-success'), 'on a critical success')
  assert.equal(said('terrain:urban'), 'in urban terrain')
  assert.equal(said('origin:deity:slug:zon-kuthon'), 'against followers of Zon Kuthon')
  assert.equal(said('change-shape:humanoid'), 'in your humanoid shape')
  assert.equal(said('spellcasting:occult'), 'with occult spells')
})

test('comparisons the build cannot answer are said, not dropped', () => {
  assert.equal(said({ gte: ['self:condition:cursebound', 2] }), 'while cursebound 2 or higher')
  assert.equal(said({ lte: ['hp-percent', 50] }), 'at half your Hit Points or fewer')
  assert.equal(said({ gt: ['map:increases', 0] }), 'with a multiple attack penalty')
  assert.equal(said({ gte: ['target:size', 3] }), 'against a Large or larger creature')
  assert.equal(said({ lte: ['target:level', 'self:level'] }), 'against a creature of your level or lower')
})
