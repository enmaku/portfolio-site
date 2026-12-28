// What the Gear tab does, through the store: moving, settings and coins saved with the character.
import test, { before, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { loadBundleFromDisk } from '../rules/bundleFromDisk.js'
import { rules } from '../rules/rules.js'
import { state, view, openPreset, undo, tempHp } from '../store/index.js'
import { restAll } from '../conditions/condActions.js'
import { setRule } from '../plan/variants.js'
import { bulk, bulkOf, containerLoad, investment, moveItem, toggleInvest, setCoins, headerText, addItem } from './gear.js'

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

test('a Gear section header counts its items in the singular and the plural', () => {
  assert.equal(headerText(1, ''), '1 item')
  assert.equal(headerText(2, ''), '2 items')
  assert.equal(headerText(0, ''), '0 items')
  assert.equal(headerText(2, "doesn't count toward Bulk"), "2 items · doesn't count toward Bulk")
  assert.equal(headerText(1, "doesn't count toward Bulk"), "1 item · doesn't count toward Bulk")
})

test('the Gear tab headers spell the count with headerText', () => {
  const tab = readFileSync(fileURLToPath(new URL('./GearTab.vue', import.meta.url)), 'utf8')
  assert.match(tab, /headerText\(gr\.items\.length/, 'the section header must count through headerText, not "N items"')
  assert.doesNotMatch(tab, /\}\}\s*items/, 'a header still writes "N items" by hand')
})

test('investing a Belt of Long Life, and a 24 h rest, say the temporary HP it gives (#1038)', () => {
  addItem('equipment:belt-of-long-life')
  const belt = () => row('Belt of Long Life')
  state.notice = ''
  toggleInvest(belt())
  assert.deepEqual([tempHp(), state.notice], [15, '15 temporary HP from Belt of Long Life'])
  assert.ok(restAll({ kind: '24h', label: '24 h' }).message.includes('15 temp HP from Belt of Long Life'))
  assert.equal(tempHp(), 15)
})
