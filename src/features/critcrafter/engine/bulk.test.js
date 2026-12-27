// Bulk, limits and what containers hide (Player Core, "Bulk"). Numbers are worked by hand.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, value, stat, HUMAN_FIGHTER } from './testing.js'

const add = (s, uid, item, o = {}) => s.apply({ type: 'addItem', uid, item: `equipment:${item}`, ...o })
const fighter = async () => choose(await open(), HUMAN_FIGHTER) // Str +4
const money = (s, m) => s.apply({ type: 'setMoney', money: { pp: 0, gp: 0, sp: 0, cp: 0, ...m } })

test('you are encumbered past 5 + Strength, and carry at most 10 + Strength', async () => {
  const s = await fighter()
  assert.deepEqual([value(s, 'bulk'), value(s, 'bulk-encumbered'), value(s, 'bulk-max')], [0, 9, 14])
  add(s, 'plate', 'full-plate') // 4 Bulk worn, 5 carried
  add(s, 'chain', 'chain-mail') // 2, 3 carried
  assert.equal(value(s, 'bulk'), 8)
  add(s, 'club', 'club') // 1
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9]) add(s, `d${n}`, 'dagger') // nine light items: 0.9, rounded down
  assert.deepEqual([s.view.bulk.total, s.view.bulk.encumbered], [9.9, false])
  add(s, 'd10', 'dagger')
  assert.deepEqual([s.view.bulk.total, s.view.bulk.encumbered, s.view.bulk.overMax], [10, true, false])
  s.apply({ type: 'equip', uid: 'plate', on: true })
  assert.equal(value(s, 'bulk'), 9, 'armor weighs 1 less worn than carried')
})

test('1,000 coins are 1 Bulk, unless coins are weightless', async () => {
  const s = await fighter()
  money(s, { gp: 1500, cp: 600 })
  assert.equal(value(s, 'bulk'), 2)
  s.apply({ type: 'setVariant', key: 'weightlessCoins', on: true })
  assert.equal(value(s, 'bulk'), 0)
  assert.equal(s.view.character.variants.weightlessCoins, true)
})

test('with no Bulk tracking there is no Bulk, and weightless coins goes off with it', async () => {
  const s = await fighter()
  s.apply({ type: 'setVariant', key: 'weightlessCoins', on: true })
  for (const n of [1, 2, 3]) add(s, `p${n}`, 'full-plate')
  s.apply({ type: 'setVariant', key: 'noBulkTracking', on: true })
  assert.deepEqual(s.view.character.variants, { noBulkTracking: true })
  assert.equal(stat(s, 'bulk'), undefined)
  assert.deepEqual([s.view.bulk.tracked, s.view.bulk.encumbered, s.view.bulk.overMax], [false, false, false])
  s.undo()
  assert.equal(value(s, 'bulk'), 15)
})

test('a worn backpack ignores the first 2 Bulk; stowed or carried it has light Bulk', async () => {
  const s = await fighter()
  add(s, 'pack', 'backpack')
  add(s, 'a', 'club', { in: 'pack' })
  add(s, 'b', 'club', { in: 'pack' })
  add(s, 'c', 'club', { in: 'pack' })
  assert.equal(value(s, 'bulk'), 3.1)
  s.apply({ type: 'equip', uid: 'pack', on: true })
  assert.equal(value(s, 'bulk'), 1)
  assert.deepEqual(s.view.bulk.containers.pack, { capacity: 4, load: 3, ignored: 2, extradimensional: false })
})

test('a worn Chair Storage ignores the first 2 Bulk and gives no limit on what it holds (#907)', async () => {
  const s = await fighter()
  add(s, 'chair', 'chair-storage')
  add(s, 'a', 'club', { in: 'chair' })
  add(s, 'b', 'club', { in: 'chair' })
  add(s, 'c', 'club', { in: 'chair' })
  assert.equal(value(s, 'bulk'), 3)
  s.apply({ type: 'equip', uid: 'chair', on: true })
  assert.equal(value(s, 'bulk'), 1)
  // The description gives no capacity, so the container has none: 3 Bulk of clubs still fit.
  assert.deepEqual(s.view.bulk.containers.chair, { capacity: null, load: 3, ignored: 2, extradimensional: false })
})

test('contents of an extradimensional container do not count, and what is not carried counts nothing', async () => {
  const s = await fighter()
  add(s, 'pouch', 'spacious-pouch-type-i') // 1 Bulk
  add(s, 'a', 'full-plate', { in: 'pouch' })
  assert.equal(value(s, 'bulk'), 1)
  assert.equal(s.view.bulk.containers.pouch.load, 5)
  add(s, 'far', 'full-plate', { in: 'not-carried' })
  assert.equal(value(s, 'bulk'), 1)
})

test('ammunition counts in tens, and a feat can raise the limits', async () => {
  const s = await fighter()
  add(s, 'arrows', 'arrows', { qty: 25 })
  assert.equal(value(s, 'bulk'), 0.2)
  choose(s, { 'general-3': 'Hefty Hauler' }) // +2 to both limits
  s.apply({ type: 'setLevel', level: 3 })
  assert.deepEqual([value(s, 'bulk-encumbered'), value(s, 'bulk-max')], [11, 16])
})
