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

// #984 (F-settings-04): the Settings row and the toast counted a rule's own slots only, so the feat one of them granted went
// uncounted: 1 dormant against the Feats tab's Dormant (2). A pick's dormancy reaches what it grants.
const dormantPicks = () => state.slots.filter((s) => s.kind === 'feat' && s.value && s.level <= state.level && s.status === 'dormant')

test('turning Ancestry Paragon off counts the pick it grants as dormant too, as the Feats tab does', () => {
  setLevel(1)
  setRule('ancestryParagon', true)
  setPick(slotById('ancestry-paragon-1'), 'Natural Ambition')
  setPick(slotById('granted:ancestry-paragon-1'), 'Sudden Charge')
  setRule('ancestryParagon', false)
  assert.equal(state.variants.ancestryParagon, false)
  assert.equal(dormantPicks().length, 2)
  assert.equal(keptPicks('ancestryParagon'), dormantPicks().length)
  assert.match(vs.toast.caption, /2 picks dormant until you turn it back on/)
})

test('turning Ancestry Paragon back on counts both picks back in use', () => {
  setLevel(1)
  setRule('ancestryParagon', true)
  setPick(slotById('ancestry-paragon-1'), 'Natural Ambition')
  setPick(slotById('granted:ancestry-paragon-1'), 'Sudden Charge')
  setRule('ancestryParagon', false)
  setRule('ancestryParagon', true)
  assert.equal(keptPicks('ancestryParagon'), 0)
  assert.match(vs.toast.caption, /2 kept picks back in use/)
  assert.equal(slotById('granted:ancestry-paragon-1').value, 'Sudden Charge')
})
