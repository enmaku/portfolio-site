// What is held, worn and raised: two hands, one body armor, one shield (the mobile viewer's rules, CONTEXT.md "hands").
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, give, item } from './testing.js'

const equip = (s, uid, on = true) => s.apply({ type: 'equip', uid, on })
const using = (s) => s.view.gear.filter((g) => g.held || g.worn).map((g) => [g.uid, g.held || 'worn'])

test('an added item is carried, and kept in the shape of the native format', async () => {
  const s = await open()
  give(s, { sword: 'equipment:longsword', pack: 'equipment:backpack' })
  s.apply({ type: 'addItem', item: 'equipment:dagger', in: 'pack' })
  assert.deepEqual(s.view.character.inventory.items, [
    { uid: 'sword', item: { id: 'equipment:longsword', name: 'Longsword' }, qty: 1, in: null },
    { uid: 'pack', item: { id: 'equipment:backpack', name: 'Backpack' }, qty: 1, in: null },
    { uid: 'i1', item: { id: 'equipment:dagger', name: 'Dagger' }, qty: 1, in: 'pack' },
  ])
  assert.deepEqual(s.history, ['Added Longsword', 'Added Backpack', 'Added Dagger'])
  assert.equal(item(s, 'i1').kind, 'weapon')
  assert.throws(() => s.apply({ type: 'addItem', item: 'equipment:no-such-thing' }), /no-such-thing/)
})

test('taking an item in hand is saved as its loadout, and can be undone', async () => {
  const s = give(await open(), { axe: 'equipment:greataxe', knife: 'equipment:dagger' })
  assert.deepEqual(s.view.hands, { used: 0, max: 2 })
  assert.equal(equip(s, 'axe').label, 'Held Greataxe')
  assert.equal(s.view.character.inventory.items[0].held, 2)
  assert.deepEqual(s.view.hands, { used: 2, max: 2 })
  equip(s, 'axe', false)
  assert.equal('held' in s.view.character.inventory.items[0], false)
  s.undo()
  assert.equal(item(s, 'axe').held, 2)
})

test('with both hands full the earliest weapon is put away', async () => {
  const s = give(await open(), { a: 'equipment:dagger', b: 'equipment:hatchet', c: 'equipment:light-hammer' })
  equip(s, 'a'); equip(s, 'b')
  const r = equip(s, 'c')
  assert.deepEqual(r.putAway, [{ uid: 'a', lowered: false }])
  assert.deepEqual(using(s), [['b', 1], ['c', 1]])
})

test('a two-hand weapon can be held in one hand or two, and a wider grip frees the other hand', async () => {
  const s = give(await open(), { staff: 'equipment:staff', knife: 'equipment:dagger', sword: 'equipment:longsword' })
  assert.deepEqual([item(s, 'staff').grip, item(s, 'staff').canRegrip], [1, true])
  assert.equal(item(s, 'sword').canRegrip, false)
  equip(s, 'staff'); equip(s, 'knife')
  assert.deepEqual(s.apply({ type: 'setGrip', uid: 'staff', hands: 2 }).putAway, [{ uid: 'knife', lowered: false }])
  assert.deepEqual(using(s), [['staff', 2]])
  equip(s, 'staff', false)
  assert.equal(item(s, 'staff').grip, 2, 'the grip is remembered')
  equip(s, 'staff')
  assert.equal(item(s, 'staff').held, 2)
  assert.equal(s.apply({ type: 'setGrip', uid: 'sword', hands: 2 }).changed, false)
})

test('one body armor at a time, and there is no taking off without putting on', async () => {
  const s = give(await open(), { cloth: 'equipment:explorers-clothing', plate: 'equipment:full-plate' })
  equip(s, 'cloth'); equip(s, 'plate')
  assert.deepEqual(using(s), [['plate', 'worn']])
  assert.equal(equip(s, 'plate', false).changed, false)
})

test('one shield at a time: it takes a hand, and only an equipped one can be raised', async () => {
  const s = give(await open(), { steel: 'equipment:steel-shield', wood: 'equipment:wooden-shield', axe: 'equipment:greataxe' })
  assert.equal(s.apply({ type: 'raise', uid: 'steel', on: true }).changed, false)
  equip(s, 'axe')
  assert.deepEqual(equip(s, 'steel').putAway, [{ uid: 'axe', lowered: false }])
  s.apply({ type: 'raise', uid: 'steel', on: true })
  assert.equal(item(s, 'steel').raised, true)
  equip(s, 'wood')
  assert.deepEqual([using(s), item(s, 'steel').raised, item(s, 'wood').raised], [[['wood', 1]], false, false])
  assert.deepEqual(equip(s, 'axe').putAway, [{ uid: 'wood', lowered: false }])
})

test('a buckler takes a hand only while it is raised', async () => {
  const s = give(await open(), { buckler: 'equipment:buckler', axe: 'equipment:greataxe' })
  equip(s, 'buckler'); equip(s, 'axe')
  assert.deepEqual(using(s), [['buckler', 'worn'], ['axe', 2]])
  assert.deepEqual(s.apply({ type: 'raise', uid: 'buckler', on: true }).putAway, [{ uid: 'axe', lowered: false }])
  assert.deepEqual(s.view.hands, { used: 1, max: 2 })
  assert.deepEqual(equip(s, 'axe').putAway, [{ uid: 'buckler', lowered: true }])
  assert.deepEqual([item(s, 'buckler').worn, item(s, 'buckler').raised], [true, false])
})

test('drawing a weapon takes it out of its container; what is not carried is neither held nor worn', async () => {
  const s = give(await open(), { pack: 'equipment:backpack', knife: 'equipment:dagger' })
  s.apply({ type: 'addItem', uid: 'axe', item: 'equipment:hatchet', in: 'pack' })
  equip(s, 'axe')
  assert.equal(item(s, 'axe').in, null)
  s.apply({ type: 'addItem', uid: 'far', item: 'equipment:club', in: 'not-carried' })
  assert.deepEqual([item(s, 'far').carried, item(s, 'axe').carried], [false, true])
})

test('removing an item takes its modifiers, and what it held stays where it was', async () => {
  const s = give(await open(), { pack: 'equipment:backpack', knife: 'equipment:dagger' })
  s.apply({ type: 'addItem', uid: 'axe', item: 'equipment:hatchet', in: 'pack' })
  s.apply({ type: 'setModifier', stat: 'strike:axe', amount: 1 })
  s.apply({ type: 'setModifier', stat: 'strike:axe:damage', amount: 2 })
  s.apply({ type: 'setModifier', stat: 'strike:knife', amount: 1 })
  assert.equal(s.apply({ type: 'removeItem', uid: 'pack' }).label, 'Removed Backpack')
  assert.equal(item(s, 'axe').in, null)
  s.apply({ type: 'removeItem', uid: 'axe' })
  assert.deepEqual(s.view.character.modifiers.map((m) => m.stat), ['strike:knife'])
})

test('raising a shield and a remembered grip are table state, not part of the inventory', async () => {
  const s = give(await open(), { steel: 'equipment:steel-shield' })
  equip(s, 'steel')
  const before = JSON.stringify(s.view.character.inventory)
  s.apply({ type: 'raise', uid: 'steel', on: true })
  assert.equal(JSON.stringify(s.view.character.inventory), before)
})
