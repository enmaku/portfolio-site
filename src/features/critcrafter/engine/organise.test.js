// Moving items about, investment and quantities.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, give, item } from './testing.js'

const gear = async () => give(await open(), { pack: 'equipment:backpack', sack: 'equipment:sack', knife: 'equipment:dagger', cloak: 'equipment:clandestine-cloak', plate: 'equipment:full-plate', torch: 'equipment:torch' })
const move = (s, uid, to) => s.apply({ type: 'moveItem', uid, to })
const where = (s, uid) => { const g = item(s, uid); return [g.in, g.held, g.worn, g.invested] }

test('an item moves between carried, containers and not carried', async () => {
  const s = await gear()
  assert.equal(move(s, 'knife', 'pack').label, 'Moved Dagger to Backpack')
  assert.equal(item(s, 'knife').in, 'pack')
  move(s, 'pack', 'sack')
  assert.equal(move(s, 'sack', 'pack').changed, false, 'a container cannot go into what it holds')
  assert.equal(move(s, 'sack', 'sack').changed, false)
  assert.equal(move(s, 'torch', 'knife').changed, false, 'only containers hold things')
  move(s, 'sack', 'not-carried')
  assert.equal(item(s, 'knife').carried, false)
  move(s, 'knife', null)
  assert.deepEqual([item(s, 'knife').in, item(s, 'knife').carried], [null, true])
})

test('moving to worn and held takes an item up, and moving to carried puts it away', async () => {
  const s = await gear()
  move(s, 'knife', 'in-use'); move(s, 'pack', 'in-use'); move(s, 'plate', 'in-use')
  assert.deepEqual([item(s, 'knife').held, item(s, 'pack').worn, item(s, 'plate').worn], [1, true, true])
  assert.equal(move(s, 'torch', 'in-use').changed, true)
  move(s, 'knife', null); move(s, 'pack', null)
  assert.deepEqual([item(s, 'knife').held, item(s, 'pack').worn], [0, false])
  assert.equal(move(s, 'plate', null).changed, false, 'armor comes off by putting on another')
  move(s, 'plate', 'pack')
  assert.equal(item(s, 'plate').worn, false)
})

test('Chair Storage takes what is moved into it (#907)', async () => {
  const s = give(await open(), { chair: 'equipment:chair-storage', knife: 'equipment:dagger' })
  assert.equal(move(s, 'knife', 'chair').label, 'Moved Dagger to Chair Storage')
  assert.deepEqual([item(s, 'knife').in, item(s, 'knife').carried], ['chair', true])
})

test('investing wears the item and counts it; an invested item is never in a container', async () => {
  const s = await gear()
  move(s, 'cloak', 'pack')
  s.apply({ type: 'invest', uid: 'cloak', on: true })
  assert.deepEqual(where(s, 'cloak'), [null, 0, true, true])
  assert.deepEqual(s.view.investment, { count: 1, max: 10 })
  assert.equal(move(s, 'cloak', 'pack').label, 'Moved Clandestine Cloak to Backpack (no longer invested)')
  assert.deepEqual(where(s, 'cloak'), ['pack', 0, false, false])
  assert.equal(s.apply({ type: 'invest', uid: 'knife', on: true }).changed, false, 'no invested trait')
})

test('taking off an invested item ends the investment', async () => {
  const s = await gear()
  s.apply({ type: 'invest', uid: 'cloak', on: true })
  s.apply({ type: 'equip', uid: 'cloak', on: false })
  assert.deepEqual(where(s, 'cloak'), [null, 0, false, false])
})

test('only stackable items have a quantity', async () => {
  const s = await gear()
  s.apply({ type: 'setQty', uid: 'torch', qty: 5 })
  assert.equal(item(s, 'torch').qty, 5)
  assert.equal(s.apply({ type: 'setQty', uid: 'knife', qty: 2 }).changed, false)
  s.apply({ type: 'addItem', item: 'equipment:club', qty: 3 })
  assert.deepEqual(s.view.gear.filter((g) => g.name === 'Club').map((g) => g.qty), [1, 1, 1])
})

test('where things are, what is invested, the coins and the Bulk house rules survive saving and reopening', async () => {
  const s = await gear()
  move(s, 'knife', 'pack')
  s.apply({ type: 'invest', uid: 'cloak', on: true })
  s.apply({ type: 'setMoney', money: { pp: 0, gp: 12, sp: 0, cp: 0 } })
  s.apply({ type: 'setVariant', key: 'noBulkTracking', on: true })
  const again = await open({ document: s.write({ id: 'c1', name: 'Pip', now: '2026-12-25T00:00:00Z' }) })
  assert.deepEqual([where(again, 'knife'), where(again, 'cloak')], [['pack', 0, false, false], [null, 0, true, true]])
  assert.deepEqual([again.view.character.inventory.money.gp, again.view.character.variants], [12, { noBulkTracking: true }])
})

test('holding and wearing are table state; where things are kept is saved; all of it reopens', async () => {
  const s = await gear()
  s.apply({ type: 'setMoney', money: { pp: 0, gp: 7, sp: 0, cp: 0 } })
  move(s, 'torch', 'pack')
  move(s, 'knife', 'in-use'); move(s, 'pack', 'in-use')
  assert.deepEqual(s.table.use, { knife: { held: 1 }, pack: { worn: true } })
  const document = s.write({ id: 'c1', name: 'Pip', now: '2026-12-25T00:00:00Z' })
  const again = await open({ document, table: s.table })
  assert.deepEqual([where(again, 'knife'), where(again, 'pack'), where(again, 'torch')[0], again.view.character.inventory.money.gp], [[null, 1, false, false], [null, 0, true, false], 'pack', 7])
  const saved = await open({ document })
  assert.deepEqual([where(saved, 'knife')[1], where(saved, 'pack')[2], where(saved, 'torch')[0]], [0, false, 'pack'])
  move(again, 'knife', 'pack')
  assert.deepEqual([item(again, 'knife').in, again.table.use], ['pack', { pack: { worn: true } }])
})
