// Runes on weapons, armor and shields (GM Core pp. 223-236; owner rulings #672, #693, #705, #707).
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, give, item, stat, HUMAN_FIGHTER } from './testing.js'

// Str +4, Dex +2; expert with martial weapons, trained with light armor.
const fighter = async (level = 1) => {
  const s = choose(await open(), HUMAN_FIGHTER)
  s.apply({ type: 'setLevel', level })
  s.apply({ type: 'setMoney', money: { pp: 0, gp: 20000, sp: 0, cp: 0 } })
  return s
}
const coins = (s) => s.view.character.inventory.money.gp
const etch = (s, uid, slot, value, more = {}) => s.apply({ type: 'etchRune', uid, slot, value, ...more })
const runes = (s, uid) => s.view.runesOn(uid)
const statuses = (s, uid) => runes(s, uid).property.map((r) => [r.name, r.status])
const line = (s, key, label) => stat(s, key).lines.find((l) => l.label === label)
const strike = (s, uid) => s.view.sheet.stats[`strike-damage:${uid}`]

test('buying a potency rune pays its price and adds its item bonus to the attack', async () => {
  const s = give(await fighter(), { sword: 'equipment:longsword' })
  const before = stat(s, 'strike:sword').value
  assert.equal(etch(s, 'sword', 'potency', 1).label, 'Bought and etched +1 weapon potency on Longsword (35 gp)')
  assert.equal(coins(s), 19965)
  assert.equal(stat(s, 'strike:sword').value, before + 1)
  assert.equal(line(s, 'strike:sword', '+1 weapon potency rune').type, 'item')
  assert.deepEqual(s.view.character.inventory.items[0].runes, { potency: 1 })
})

test('an upgrade costs the difference; added for free costs nothing; what cannot be afforded is refused', async () => {
  const s = give(await fighter(), { sword: 'equipment:longsword' })
  etch(s, 'sword', 'potency', 1)
  assert.equal(etch(s, 'sword', 'potency', 2).label, 'Upgraded +2 weapon potency on Longsword (900 gp)')
  assert.equal(coins(s), 19065)
  etch(s, 'sword', 'striking', 1, { free: true })
  assert.equal(coins(s), 19065)
  s.apply({ type: 'setMoney', money: { pp: 0, gp: 1, sp: 0, cp: 0 } })
  assert.equal(etch(s, 'sword', 'potency', 3).changed, false)
})

test('striking adds weapon dice and property runes add their damage', async () => {
  const s = give(await fighter(12), { sword: 'equipment:longsword' })
  etch(s, 'sword', 'potency', 1)
  etch(s, 'sword', 'striking', 2)
  etch(s, 'sword', 'property', 'equipment:flaming')
  assert.equal(strike(s, 'sword').damage.number, 3)
  assert.deepEqual(strike(s, 'sword').damage.extra, [{ number: 1, faces: 6, bonus: 0, type: 'fire', from: 'Flaming rune' }])
})

test('slots are potency, one more for orichalcum, four at most', async () => {
  const s = give(await fighter(20), { sword: 'equipment:longsword', shield: 'equipment:steel-shield' })
  assert.equal(runes(s, 'sword').slots, 0)
  etch(s, 'sword', 'potency', 3)
  assert.equal(runes(s, 'sword').slots, 3)
  const orichalcum = { material: { id: 'equipment:orichalcum-ingot', name: 'Orichalcum' }, grade: 'high' }
  const items = s.view.character.inventory.items.map((it) => ({ ...it, material: orichalcum }))
  s.apply({ type: 'mark', label: 'material', items })
  assert.equal(runes(s, 'sword').slots, 4)
  assert.equal(runes(s, 'shield').slots, 0)
  assert.equal(etch(s, 'shield', 'property', 'equipment:flaming').changed, false)
})

test('a rune past the slots is dormant and does nothing; only the highest copy of one counts', async () => {
  const s = give(await fighter(16), { sword: 'equipment:longsword' })
  etch(s, 'sword', 'potency', 2)
  for (const r of ['flaming', 'flaming-greater', 'frost']) etch(s, 'sword', 'property', `equipment:${r}`)
  assert.deepEqual(statuses(s, 'sword'), [['Flaming', 'outranked'], ['Greater flaming', 'active'], ['Frost', 'dormant']])
  assert.deepEqual(strike(s, 'sword').damage.extra.map((x) => x.type), ['fire'])
})

test('a property rune upgrade replaces it and costs the difference', async () => {
  const s = give(await fighter(16), { sword: 'equipment:longsword' })
  etch(s, 'sword', 'potency', 1)
  etch(s, 'sword', 'property', 'equipment:flaming')
  const before = coins(s)
  etch(s, 'sword', 'property', 'equipment:flaming-greater', { index: 0 })
  assert.equal(before - coins(s), 6000)
  assert.deepEqual(statuses(s, 'sword'), [['Greater flaming', 'active']])
  s.apply({ type: 'removeRune', uid: 'sword', slot: 'property', index: 0 })
  assert.deepEqual(statuses(s, 'sword'), [])
})

test('armor runes: potency on AC, resilient on saves, shadow on Stealth, energy resistance', async () => {
  const s = give(await fighter(14), { coat: 'equipment:leather-armor' })
  s.apply({ type: 'equip', uid: 'coat', on: true })
  const before = ['ac', 'save:will', 'skill:stealth'].map((k) => stat(s, k).value)
  etch(s, 'coat', 'potency', 2)
  etch(s, 'coat', 'resilient', 2)
  etch(s, 'coat', 'property', 'equipment:shadow')
  etch(s, 'coat', 'property', 'equipment:energy-resistant', { selections: { damageType: 'fire' } })
  assert.deepEqual(['ac', 'save:will', 'skill:stealth'].map((k) => stat(s, k).value), [before[0] + 2, before[1] + 2, before[2] + 1])
  assert.equal(line(s, 'save:will', 'Greater resilient rune (Leather Armor)').type, 'item')
  assert.deepEqual(s.view.sheet.defences.resistances.filter((r) => r.label === 'Fire').map((r) => [r.value, r.from]), [[5, 'Energy-resistant (fire) rune']])
})

test('a shield takes a reinforcing rune: more Hardness and HP, up to the caps', async () => {
  const s = give(await fighter(7), { shield: 'equipment:steel-shield' }) // Hardness 5, HP 20
  etch(s, 'shield', 'reinforcing', 2)
  assert.deepEqual(s.view.shield('shield'), { hardness: 8, maxHp: 72, bt: 36 })
})

test('automatic bonus progression sets fundamentals aside and gives slots from its potency', async () => {
  const s = give(await fighter(10), { sword: 'equipment:longsword' })
  etch(s, 'sword', 'potency', 1)
  etch(s, 'sword', 'striking', 1)
  s.apply({ type: 'setVariant', key: 'abp', on: true })
  assert.equal(runes(s, 'sword').slots, 2)
  assert.equal(strike(s, 'sword').damage.number, 1)
  assert.equal(line(s, 'strike:sword', '+1 weapon potency rune'), undefined)
})

test('value counts every rune, and selling pays half', async () => {
  const s = give(await fighter(), { sword: 'equipment:longsword' })
  etch(s, 'sword', 'potency', 1, { free: true })
  etch(s, 'sword', 'striking', 1, { free: true })
  const worth = s.view.valueOf('sword')
  assert.deepEqual([worth.cp, worth.level], [10000, 4])
  s.apply({ type: 'sellItem', uid: 'sword' })
  assert.equal(coins(s), 20050)
  assert.equal(item(s, 'sword'), undefined)
})

test("a specific weapon's own runes count, and add nothing to its price", async () => {
  const s = give(await fighter(10), { axe: 'equipment:chaplains-cudgel' })
  assert.equal(runes(s, 'axe').potency, 1)
  assert.equal(strike(s, 'axe').damage.number, 2)
  assert.equal(s.view.valueOf('axe').lines.length, 1)
})

test('a rune is refused a place its usage forbids, with the reason', async () => {
  const s = give(await fighter(10), { sword: 'equipment:longsword' })
  const why = (name) => s.view.runeChoices('sword', 'property').find((c) => c.name === name)?.whys.map((w) => w.text)
  assert.deepEqual(why('Returning'), ['Thrown weapons only'])
  assert.deepEqual(why('Keen'), ['Rune 13, above your level', 'Uncommon: needs access'])
  assert.equal(why('Shadow'), undefined)
})
