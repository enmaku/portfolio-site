// What the Gear tab does, through the store: moving, settings and coins saved with the character.
import test, { before, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { loadBundleFromDisk } from '../rules/bundleFromDisk.js'
import { rules } from '../rules/rules.js'
import { state, view, openPreset, undo } from '../store/index.js'
import { setRule } from '../plan/variants.js'
import { bulk, bulkOf, containerLoad, investment, moveItem, toggleInvest, setCoins } from './gear.js'

before(async () => { rules.bundle.value = await loadBundleFromDisk() })
beforeEach(() => { openPreset('levelup', 'Pip') })
const row = (name) => state.gear.find((g) => g.name === name)

test('the Gear tab moves items between its groups and containers', () => {
  const pack = row('Backpack')
  moveItem(row('Dagger'), 'in-use')
  assert.equal(row('Dagger').on, true)
  moveItem(row('Dagger'), pack.uid)
  assert.deepEqual([row('Dagger').on, row('Dagger').in], [false, pack.uid])
  moveItem(row('Dagger'), 'stash')
  assert.equal(row('Dagger').in, 'stash')
  moveItem(row('Dagger'), null)
  assert.equal(row('Dagger').in, null)
})

test('Bulk, coins and the two house rules are saved with the character', () => {
  const pack = row('Backpack')
  const total = bulk.value.total
  assert.ok(total > 0)
  assert.equal(containerLoad(pack), bulk.value.containers[pack.uid].load)
  assert.equal(bulkOf(row('Staff')), 1)
  setCoins({ pp: 0, gp: 2000, sp: 0, cp: 0 })
  assert.deepEqual([view.value.character.inventory.money.gp, bulk.value.total], [2000, Math.round((total + 2) * 10) / 10])
  setRule('weightlessCoins', true)
  assert.deepEqual([view.value.character.variants.weightlessCoins, state.variants.weightlessCoins, bulk.value.total], [true, true, total])
  setRule('noBulk', true)
  assert.deepEqual([view.value.character.variants.noBulkTracking, state.variants.noBulk, state.variants.weightlessCoins, bulk.value.tracked], [true, true, false, false])
  undo()
  assert.deepEqual([state.variants.noBulk, state.variants.weightlessCoins], [false, true])
  undo(); undo()
  assert.equal(state.money.gp, view.value.character.inventory.money.gp)
  assert.notEqual(state.money.gp, 2000)
})

test('the invested chip counts, and storing an invested item ends it', () => {
  const bracers = row('Bracers of Missile Deflection')
  assert.deepEqual(investment.value, { count: 1, max: 10 })
  moveItem(bracers, row('Backpack').uid)
  assert.deepEqual([investment.value.count, bracers.invested], [0, false])
  toggleInvest(bracers)
  assert.deepEqual([investment.value.count, bracers.in, bracers.worn], [1, null, true])
})
