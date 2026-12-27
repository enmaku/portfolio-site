// #887 (F-gear-02): the Bulk tooltip says whether Encumbered is on the condition strip. Over the limit the engine applies it, but the
// player can take it off the strip by hand, and the tooltip must not keep saying it is there once it is gone.
import test, { before, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { loadBundleFromDisk } from '../rules/bundleFromDisk.js'
import { rules } from '../rules/rules.js'
import { state, openPreset } from '../store/index.js'
import { addItem, bulk, encumberedNote, encumberedOn } from './gear.js'
import { itemNamed } from './catalog.js'
import { removeCond, setCond } from '../conditions/condActions.js'

before(async () => { rules.bundle.value = await loadBundleFromDisk() })
beforeEach(() => { openPreset('levelup', 'Pip'); state.notice = '' })

// Pip already carries 5.4 Bulk against a 5 limit and a 10 maximum; a carried Chain Mail adds 3.
const carry = (n) => { for (let i = 0; i < n; i++) addItem(itemNamed('Chain Mail').id) }
const offStrip = () => removeCond('self', state.conds.self.find((c) => c.id === 'encumbered'))

test('the Encumbered note keeps the rules, and names the strip only while it is there', () => {
  assert.equal(encumberedNote.value, '')
  carry(1)
  assert.equal(encumberedNote.value, 'Encumbered: clumsy 1 and −10 ft Speed (on your condition strip).')
  offStrip()
  assert.match(encumberedNote.value, /clumsy 1 and −10 ft Speed/)
  assert.match(encumberedNote.value, /removed/i)
  assert.doesNotMatch(encumberedNote.value, /on your condition strip/)
})

test('the note follows the condition strip as Encumbered goes off it and comes back', () => {
  carry(1)
  assert.deepEqual([bulk.value.encumbered, encumberedOn.value], [true, true])
  offStrip()
  assert.deepEqual([bulk.value.encumbered, encumberedOn.value], [true, false])
  setCond('self', 'encumbered', 1)
  assert.equal(encumberedOn.value, true)
})

test('over the maximum the note is the maximum’s, not Encumbered’s', () => {
  carry(3)
  assert.equal(bulk.value.overMax, true)
  assert.match(encumberedNote.value, /over your maximum/i)
})
