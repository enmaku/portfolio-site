// Armor and shields in the numbers. Values from Player Core, "Armor" and "Shields", added up by hand for the level 1 human fighter
// (Str +4, Dex +2, trained in all armor: 2 + 1).
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, give, stat, value, HUMAN_FIGHTER } from './testing.js'

const equip = (s, ...uids) => { for (const uid of uids) s.apply({ type: 'equip', uid, on: true }); return s }
const lines = (s, key) => stat(s, key).lines.filter((l) => !l.struck).map((l) => [l.label, l.value])
const fighter = async (gear, changes = {}) => give(choose(await open(), { ...HUMAN_FIGHTER, ...changes }), gear)

test('AC is 10, Dexterity up to the cap, the proficiency with the armor and its item bonus', async () => {
  const s = await fighter({ cloth: 'equipment:explorers-clothing', mail: 'equipment:breastplate' })
  assert.equal(value(s, 'ac'), 10 + 2 + 3)
  equip(s, 'cloth')
  assert.equal(value(s, 'ac'), 10 + 2 + 3)
  equip(s, 'mail') // +4, Dex cap +1
  assert.deepEqual(lines(s, 'ac'), [['Base', 10], ['Dex (capped at +1 by Breastplate)', 1], ['Trained (Fighter)', 2], ['Level', 1], ['Breastplate', 4]])
  assert.equal(value(s, 'ac'), 18)
})

test('a raised shield adds a circumstance bonus, and only while raised', async () => {
  const s = equip(await fighter({ plate: 'equipment:full-plate', steel: 'equipment:steel-shield' }), 'plate', 'steel')
  assert.equal(value(s, 'ac'), 10 + 0 + 3 + 6)
  s.apply({ type: 'raise', uid: 'steel', on: true })
  assert.equal(value(s, 'ac'), 21)
  assert.deepEqual(stat(s, 'ac').lines.at(-1), { label: 'Steel Shield (raised)', value: 2, type: 'circumstance' })
  s.apply({ type: 'raise', uid: 'steel', on: false })
  assert.equal(value(s, 'ac'), 19)
})

test('armor the class is not trained in gives no proficiency', async () => {
  const s = equip(give(choose(await open(), { class: 'Wizard' }), { hide: 'equipment:leather-armor' }), 'hide')
  assert.equal(value(s, 'ac'), 10 + 0 + 0 + 1)
  assert.deepEqual(lines(s, 'ac')[2], ['Untrained', 0])
})

test('armor too heavy for the character slows it and hinders its Strength and Dexterity skills', async () => {
  // Full plate: check penalty -3, Speed penalty -10, Strength +4.
  const strong = equip(await fighter({ plate: 'equipment:full-plate' }), 'plate')
  assert.equal(value(strong, 'speed'), 25 - 5)
  assert.equal(value(strong, 'skill:athletics'), 7)
  const boosts = { ...HUMAN_FIGHTER['boosts-1'], ancestry: ['int', 'dex'] } // Str +3
  const weak = equip(await fighter({ plate: 'equipment:full-plate' }, { 'boosts-1': boosts }), 'plate')
  assert.equal(value(weak, 'speed'), 25 - 10)
  assert.equal(value(weak, 'skill:athletics'), 3 + 3 - 3)
  assert.equal(value(weak, 'skill:stealth'), 2 - 3)
  assert.equal(value(weak, 'skill:lore:Farming'), 1 + 3)
})

test('flexible armor spares Acrobatics and Athletics, and noisy armor always hinders Stealth', async () => {
  // Chain mail: check penalty -2, Strength +3, flexible and noisy.
  const s = equip(await fighter({ mail: 'equipment:chain-mail' }), 'mail')
  assert.deepEqual([value(s, 'skill:stealth'), value(s, 'skill:thievery'), value(s, 'skill:acrobatics')], [2 - 2, 2, 5])
  const boosts = { ...HUMAN_FIGHTER['boosts-1'], class: ['str'], ancestry: ['int', 'dex'], free: ['int', 'dex', 'con', 'wis'] } // Str +2, Dex +2
  choose(s, { 'boosts-1': boosts })
  assert.deepEqual([value(s, 'skill:thievery'), value(s, 'skill:acrobatics')], [2 - 2, 5])
})

test('a tower shield slows whoever carries it in hand', async () => {
  const s = equip(await fighter({ wall: 'equipment:tower-shield' }), 'wall')
  assert.equal(value(s, 'speed'), 20)
})

test('bulwark is listed for Reflex saves against damage, not added', async () => {
  const s = equip(await fighter({ plate: 'equipment:full-plate' }), 'plate')
  assert.equal(value(s, 'save:reflex'), 7)
  assert.deepEqual(stat(s, 'save:reflex').situational.map((l) => [l.label, l.value]), [['Bulwark (+3 instead of Dex, against damaging effects)', 1]])
})

test('a feat that sets a Dexterity cap without armor counts only without armor', async () => {
  // Scaly Hide (Player Core 2 dragonblood): cap +3 while unarmored. Tried on the entry itself, whoever may take it.
  const s = await fighter({ hide: 'equipment:leather-armor' })
  s.apply({ type: 'choose', slot: 'ancestry-1', value: 'feat:scales-of-steel' })
  const boosts = { free: ['dex', 'con', 'wis', 'int'] }
  choose(s, { 'boosts-5': boosts, 'boosts-10': boosts })
  s.apply({ type: 'setLevel', level: 10 }) // Dex +4
  assert.equal(stat(s, 'ac').lines.find((l) => l.type === 'ability').value, 3)
  equip(s, 'hide')
  assert.equal(stat(s, 'ac').lines.find((l) => l.type === 'ability').value, 4)
})
