// What turning a variant rule on or off does: its toast, and the picks it keeps while off.
import test, { before, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { loadBundleFromDisk } from '../rules/bundleFromDisk.js'
import { rules } from '../rules/rules.js'
import { state, openPreset, setPick, setLevel, slotById } from '../store/index.js'
import { setRule, vs, keptPicks } from './variants.js'

before(async () => { rules.bundle.value = await loadBundleFromDisk() })
beforeEach(() => { openPreset('new', ''); setPick(slotById('class'), 'Fighter'); setLevel(6) })

test('turning Automatic bonus progression off toasts that picks are dormant and counts the kept skill potency pick', () => {
  setRule('abp', true)
  setPick(slotById('abp-skill-3'), 'Athletics')
  setRule('abp', false)
  assert.equal(state.abp, false)
  assert.equal(vs.toast.message, 'Automatic bonus progression off')
  assert.match(vs.toast.caption, /Automatic bonuses gone/)
  assert.match(vs.toast.caption, /1 pick dormant until you turn it back on/)
  assert.equal(keptPicks('abp'), 1)
  assert.equal(slotById('abp-skill-3'), undefined)
})

test('turning Automatic bonus progression back on toasts the new slots and the kept pick back in use', () => {
  setRule('abp', true)
  setPick(slotById('abp-skill-3'), 'Athletics')
  setRule('abp', false)
  setRule('abp', true)
  assert.equal(state.abp, true)
  assert.equal(vs.toast.message, 'Automatic bonus progression on')
  assert.match(vs.toast.caption, /2 new slots to fill \(level 3, 6\)/)
  assert.match(vs.toast.caption, /1 kept pick back in use/)
  assert.equal(keptPicks('abp'), 1)
  assert.equal(slotById('abp-skill-3').value, 'Athletics')
})

test('turning Automatic bonus progression off with no picks still says its bonuses are gone', () => {
  setRule('abp', true)
  setRule('abp', false)
  assert.equal(vs.toast.message, 'Automatic bonus progression off')
  assert.equal(vs.toast.caption, 'Automatic bonuses gone')
  assert.equal(keptPicks('abp'), 0)
})
