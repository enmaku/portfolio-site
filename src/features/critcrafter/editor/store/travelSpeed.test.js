// #1035: travel speed is shown with Speed in the sheet's header, so the list of other numbers doesn't repeat it.
import test, { before } from 'node:test'
import assert from 'node:assert/strict'
import { loadBundleFromDisk } from '../rules/bundleFromDisk.js'
import { rules } from '../rules/rules.js'
import { engine, openPreset } from './index.js'

before(async () => { rules.bundle.value = await loadBundleFromDisk(); openPreset('new', '') })

test('travel speed is a number in feet, outside the list under Perception', () => {
  const travel = engine.value.byKey['speed:travel']
  assert.equal(travel.label, 'Travel Speed')
  assert.equal(travel.unit, 'ft')
  assert.ok(!engine.value.dcs.includes('speed:travel'), engine.value.dcs.join(' '))
})
