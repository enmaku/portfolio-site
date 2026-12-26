// Buying, selling, nicknames and what an item is worth (GM Core pp. 222-240; Player Core, "Equipment").
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, give, item } from './testing.js'
import { itemValue } from './index.js'

const coins = (s) => s.view.character.inventory.money
const rich = async (gp = 100) => { const s = await open(); s.apply({ type: 'setMoney', money: { pp: 0, gp, sp: 0, cp: 0 } }); return s }
const named = (s, name) => s.view.gear.filter((g) => g.name === name)

test('buying takes the listed price; what cannot be afforded is refused', async () => {
  const s = await rich(2)
  assert.equal(s.apply({ type: 'buyItem', item: 'equipment:longsword' }).label, 'Bought Longsword')
  assert.deepEqual([named(s, 'Longsword').length, coins(s).gp], [1, 1])
  assert.equal(s.apply({ type: 'buyItem', item: 'equipment:full-plate' }).changed, false)
  assert.deepEqual([named(s, 'Full Plate').length, coins(s).gp], [0, 1])
  s.apply({ type: 'buyItem', item: 'equipment:dagger', qty: 5 }) // 2 sp each
  assert.deepEqual([named(s, 'Dagger').length, coins(s).gp, coins(s).sp], [5, 0, 0])
  s.undo()
  assert.deepEqual([named(s, 'Dagger').length, coins(s).gp], [0, 1])
})

test('more of what stacks joins the row already there', async () => {
  const s = await rich()
  s.apply({ type: 'addItem', item: 'equipment:torch', qty: 2 })
  s.apply({ type: 'buyItem', item: 'equipment:torch', qty: 3 })
  assert.deepEqual(named(s, 'Torch').map((g) => g.qty), [5])
})

test('a kit arrives as what is in it, at the price of the kit', async () => {
  const s = await rich(2)
  assert.equal(s.apply({ type: 'buyItem', item: 'equipment:adventurers-pack' }).label, "Bought Adventurer's Pack")
  assert.deepEqual([coins(s).gp, coins(s).sp], [0, 5])
  const [pack] = named(s, 'Backpack')
  assert.deepEqual([named(s, "Adventurer's Pack").length, named(s, 'Torch')[0].qty, named(s, 'Chalk').map((g) => g.qty), named(s, 'Rope')[0].in], [0, 5, [10], pack.uid])
})

test('selling pays half the value and takes the item', async () => {
  const s = give(await rich(0), { sword: 'equipment:longsword', plate: 'equipment:full-plate', pack: 'equipment:backpack', torch: 'equipment:torch' })
  s.apply({ type: 'moveItem', uid: 'sword', to: 'pack' })
  assert.equal(s.apply({ type: 'sellItem', uid: 'plate' }).label, 'Sold Full Plate')
  assert.deepEqual([item(s, 'plate'), coins(s).gp], [undefined, 15])
  s.apply({ type: 'sellItem', uid: 'pack' })
  assert.equal(item(s, 'sword').in, null, 'what was inside stays')
  s.apply({ type: 'setQty', uid: 'torch', qty: 10 })
  const before = coins(s)
  s.apply({ type: 'sellItem', uid: 'torch', qty: 4 }) // 1 cp each
  assert.deepEqual([item(s, 'torch').qty, coins(s).cp - before.cp], [6, 2])
})

test('selling counts the runes on the item', async () => {
  const s = give(await rich(0), { sword: 'equipment:longsword' })
  s.apply({ type: 'etchRune', uid: 'sword', slot: 'potency', value: 1, free: true })
  s.apply({ type: 'sellItem', uid: 'sword' })
  assert.equal(coins(s).gp, 17) // half of 35 gp
})

test('value is the higher of the base price and material price plus runes', async () => {
  const s = await open()
  const of = (id, o) => { const v = itemValue(s.view.book.get(`equipment:${id}`), o); return [v.cp / 100, v.level] }
  const potency = { label: '+1 weapon potency', cp: 3500, lvl: 2 }
  assert.deepEqual(of('longsword'), [1, 0])
  assert.deepEqual(of('longsword', { runes: [potency] }), [35, 2])
  assert.deepEqual(of('full-plate', { runes: [{ label: 'x', cp: 100, lvl: 1 }] }), [30, 2])
  // GM Core p. 240: standard cold iron weapon 880 gp + 88 gp per Bulk; light counts as 1.
  assert.deepEqual(of('longsword', { material: { material: { id: 'material:cold-iron' }, grade: 'standard' } }), [968, 10])
  assert.deepEqual(of('dagger', { material: { material: { id: 'material:cold-iron' }, grade: 'low' }, runes: [potency] }), [79, 2])
  // Shields add the reinforcing rune to their own price.
  assert.deepEqual(of('steel-shield', { runes: [{ label: 'Reinforcing (minor)', cp: 7500, lvl: 4 }] }), [77, 4])
  // A specific item keeps its listed price.
  assert.deepEqual(of('chalice-of-justice'), [4500, 14])
})

test('a nickname is shown in place of the name, and the item is still what it is', async () => {
  const s = give(await open(), { sword: 'equipment:longsword' })
  assert.equal(s.apply({ type: 'setNickname', uid: 'sword', nickname: ' Sting ' }).label, 'Nicknamed Longsword "Sting"')
  assert.deepEqual([item(s, 'sword').nickname, item(s, 'sword').name], ['Sting', 'Longsword'])
  assert.equal(s.apply({ type: 'equip', uid: 'sword', on: true }).changed, true)
  assert.equal(s.view.sheet.strikes[0].name, 'Sting')
  assert.equal(s.apply({ type: 'setNickname', uid: 'sword', nickname: 'Longsword' }).label, 'Cleared the nickname on Longsword')
  assert.equal(item(s, 'sword').nickname, null)
})

test('mark can never leave the coins below nothing', async () => {
  const s = await rich(1)
  s.apply({ type: 'mark', label: 'x', money: { pp: 0, gp: -5, sp: 1.5, cp: 0 } })
  assert.deepEqual(coins(s), { pp: 0, gp: 0, sp: 1, cp: 0 })
})
