// Strikes from the weapons a character carries. Expected values are worked out by hand from Player Core: "Attack Rolls", "Damage Rolls",
// "Weapon Traits", and the fighter's class features. The level 1 fighter is an expert (4) at level 1 with Str +4 and Dex +2.
import test from 'node:test'
import assert from 'node:assert/strict'
import { damageText } from './index.js'
import { open, choose, give, stat, value, HUMAN_FIGHTER } from './testing.js'

const fighter = async (weapons, changes = {}, level = 1) => { const s = give(choose(await open(), { ...HUMAN_FIGHTER, ...changes }), weapons); s.apply({ type: 'setLevel', level }); return s }
const strike = (s, uid) => s.view.sheet.strikes.find((x) => x.uid === uid)
/** ["+9", "1d8+4 slashing"] */
const line = (s, uid) => { const x = strike(s, uid); return [value(s, x.attack), x.text] }
const lines = (s, key) => stat(s, key).lines.filter((l) => !l.struck).map((l) => [l.label, l.value])
const maybe = (s, key) => stat(s, key).situational.map((l) => [l.label, l.value])

test('a melee Strike uses Strength for the attack and the damage', async () => {
  const s = await fighter({ sword: 'equipment:longsword' })
  assert.deepEqual(line(s, 'sword'), [9, '1d8+4 slashing'])
  assert.deepEqual(lines(s, 'strike:sword'), [['Str', 4], ['Expert (Fighter)', 4], ['Level', 1]])
  assert.deepEqual(lines(s, 'strike-damage:sword'), [['Str', 4]])
  assert.equal(stat(s, 'strike:sword').rank, 2)
})

test('finesse takes the better of Strength and Dexterity to hit, and Strength for damage', async () => {
  const boosts = { ...HUMAN_FIGHTER['boosts-1'], class: ['dex'], ancestry: ['int', 'dex'], backgroundFree: ['dex'] } // Str +1, Dex +4
  const quick = await fighter({ rapier: 'equipment:rapier', sword: 'equipment:longsword' }, { 'boosts-1': boosts })
  assert.deepEqual([line(quick, 'rapier'), line(quick, 'sword')], [[9, '1d6+1 piercing'], [6, '1d8+1 slashing']])
  const strong = await fighter({ rapier: 'equipment:rapier' })
  assert.deepEqual(line(strong, 'rapier'), [9, '1d6+4 piercing'])
})

test('ranged Strikes use Dexterity, and add Strength to damage only when thrown or, by half, propulsive', async () => {
  const s = await fighter({ bow: 'equipment:longbow', composite: 'equipment:composite-longbow', javelin: 'equipment:javelin', blowgun: 'equipment:blowgun' })
  assert.deepEqual(['bow', 'composite', 'javelin', 'blowgun'].map((k) => line(s, k)), [[7, '1d8 piercing'], [7, '1d8+2 piercing'], [7, '1d6+4 piercing'], [7, '1 piercing']])
})

test('a negative Strength counts in full with a propulsive weapon', async () => {
  const s = give(choose(await open(), { ancestry: 'Elf', class: 'Wizard' }), { sling: 'equipment:sling' })
  const str = s.view.sheet.attributes.str.modifier
  assert.equal(strike(s, 'sling').text, str < 0 ? `1d6${str} bludgeoning` : '1d6 bludgeoning')
})

test('a bomb lists its splash and persistent damage beside the hit, with its item bonus to attack', async () => {
  const s = await fighter({ acid: 'equipment:acid-flask-lesser', better: 'equipment:alchemists-fire-moderate' })
  assert.deepEqual(line(s, 'acid'), [7, '1 acid + 1 acid splash + 1d6 persistent acid'])
  assert.deepEqual(line(s, 'better'), [8, '2d8 fire + 2 fire splash + 2 persistent fire'])
})

test('a two-hand weapon rolls a bigger die in two hands', async () => {
  const s = await fighter({ sword: 'equipment:bastard-sword' })
  s.apply({ type: 'equip', uid: 'sword', on: true })
  assert.equal(strike(s, 'sword').text, '1d8+4 slashing')
  s.apply({ type: 'setGrip', uid: 'sword', hands: 2 })
  assert.equal(strike(s, 'sword').text, '1d12+4 slashing')
})

test('traits that depend on the moment are listed, not added', async () => {
  const s = await fighter({ bow: 'equipment:longbow', axe: 'equipment:battle-axe', scimitar: 'equipment:scimitar' })
  assert.deepEqual(maybe(s, 'strike:bow'), [['Volley (target within 30 feet)', -2]])
  assert.deepEqual(maybe(s, 'strike:axe'), [['Sweep (another target than your last attack this turn)', 1]])
  assert.deepEqual(maybe(s, 'strike-damage:scimitar'), [['Forceful (second attack this turn)', 1], ['Forceful (third attack or later this turn)', 2]])
})

test('Gloom Blade says it is +2 striking in dim light or darkness, once on the Strike (#1039)', async () => {
  const s = await fighter({ gloom: 'equipment:gloom-blade' }, {}, 20)
  s.apply({ type: 'equip', uid: 'gloom', on: true })
  const said = [['Works as a +2 striking weapon in dim light or darkness', 0]]
  assert.deepEqual(maybe(s, 'strike:gloom').filter(([l]) => /dim light/.test(l)), said)
  // The Strike's breakdown lists the damage's lines too, so it is not repeated there.
  assert.deepEqual(maybe(s, 'strike-damage:gloom').filter(([l]) => /dim light/.test(l)), [])
  assert.match(strike(s, 'gloom').text, /^1d6/)
})

test('the multiple attack penalty is smaller with an agile weapon', async () => {
  const s = await fighter({ sword: 'equipment:longsword', dagger: 'equipment:dagger' })
  assert.deepEqual([strike(s, 'sword').map, strike(s, 'dagger').map], [[-5, -10], [-4, -8]])
})

test('weapon mastery and specialization follow the group the fighter chose', async () => {
  const s = await fighter({ sword: 'equipment:longsword', dagger: 'equipment:dagger' }, {}, 7)
  choose(s, { 'class:fighter-weapon-mastery#fighterWeaponMastery': 'sword' })
  // Str +4. Sword: master 6 + 7; dagger: expert 4 + 7. Specialization: +3 as a master, +2 as an expert.
  assert.deepEqual([line(s, 'sword'), line(s, 'dagger')], [[17, '1d8+7 slashing'], [15, '1d4+6 piercing']])
  assert.deepEqual(lines(s, 'strike-damage:sword'), [['Str', 4], ['Weapon Specialization', 3]])
  s.apply({ type: 'setLevel', level: 15 })
  choose(s, { 'class:weapon-legend#weaponLegend': 'sword' }) // legendary, and greater specialization doubles it
  assert.deepEqual(lines(s, 'strike-damage:sword')[1], ['Greater Weapon Specialization', 8])
})

test('a thief adds Dexterity instead of Strength to damage with finesse melee weapons', async () => {
  const s = give(choose(await open(), { ancestry: 'Human', class: 'Rogue', 'granted:class:rogues-racket': 'Thief' }), { rapier: 'equipment:rapier', club: 'equipment:club' })
  choose(s, { 'boosts-1': { ancestry: ['dex', 'str'], class: ['dex'], free: ['dex', 'con', 'wis', 'int'] } })
  assert.deepEqual([strike(s, 'rapier').text, strike(s, 'club').text], ['1d6+3 piercing', '1d6+1 bludgeoning'])
})

test('a custom modifier can go on the attack or on the damage alone', async () => {
  const s = await fighter({ sword: 'equipment:longsword' })
  s.apply({ type: 'setModifier', stat: 'strike-damage:sword', label: 'Blessing', amount: 1 })
  assert.deepEqual(line(s, 'sword'), [9, '1d8+5 slashing'])
})

test('only carried weapons have Strikes, and a nickname names them', async () => {
  const s = await fighter({ sword: 'equipment:longsword', armor: 'equipment:chain-mail', shield: 'equipment:steel-shield' })
  assert.deepEqual(s.view.sheet.strikes.map((x) => x.name), ['Longsword', 'Fist'])
  s.apply({ type: 'removeItem', uid: 'sword' })
  assert.deepEqual(s.view.sheet.strikes.map((x) => x.name), ['Fist'])
  assert.equal(stat(s, 'strike:sword'), undefined)
})

test('damage reads the same wherever it is written', () => {
  assert.equal(damageText({ number: 2, faces: 6, bonus: -1, type: 'cold', extra: [] }), '2d6-1 cold')
  assert.equal(damageText({ number: 0, faces: null, bonus: 3, type: 'fire', extra: [{ number: 1, faces: 4, bonus: 0, type: 'bleed', category: 'persistent' }] }), '3 fire + 1d4 persistent bleed')
})
