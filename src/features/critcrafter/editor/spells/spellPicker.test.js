// The spell picker's Enter and Accept share one path (F-spells-03, #956): take the staged spell and close, only when it can be taken.
import test, { before } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parse } from '@vue/compiler-sfc'
import { loadBundleFromDisk } from '../rules/bundleFromDisk.js'
import { rules } from '../rules/rules.js'
import { openPreset, apply } from '../store/index.js'
import { sp, byKey, acceptPick } from './spells.js'

before(async () => {
  rules.bundle.value = await loadBundleFromDisk()
  openPreset('new', 'Bard')
  apply({ type: 'choose', slot: 'class', value: 'class:bard' })
  apply({ type: 'setLevel', level: 20 })
})
const bard = () => byKey('class:bard')

test('accepting takes the staged spell and closes the picker; with nothing staged it does nothing', () => {
  const pick = { key: 'class:bard', list: 'rep', rank: null }
  sp.pickFor = pick
  assert.equal(acceptPick({ staged: null, known: false, pick, rank: 1 }), false)
  assert.deepEqual(sp.pickFor, pick)
  assert.ok(!(bard().rep[1] || []).includes('Alarm'))
  assert.equal(acceptPick({ staged: 'Alarm', known: false, pick, rank: 1 }), true)
  assert.equal(sp.pickFor, null)
  assert.ok((bard().rep[1] || []).includes('Alarm'))
})

test('a spell already known, whose Accept button is disabled, is not taken either', () => {
  const pick = { key: 'class:bard', list: 'rep', rank: null }
  const was = JSON.stringify(bard().rep)
  sp.pickFor = pick
  assert.equal(acceptPick({ staged: 'Alarm', known: true, pick, rank: 1 }), false)
  assert.deepEqual(sp.pickFor, pick)
  assert.equal(JSON.stringify(bard().rep), was)
  sp.pickFor = null
})

test('a spell picked for an item draft goes to the draft’s callback, then closes', () => {
  const calls = []
  const pick = { list: 'item', rank: 1, idx: 2, draft: { onPick: (...args) => calls.push(args) } }
  sp.pickFor = pick
  assert.equal(acceptPick({ staged: 'Heal', known: false, pick, rank: undefined }), true)
  assert.deepEqual(calls, [['Heal', 2]])
  assert.equal(sp.pickFor, null)
})

test('the spell picker wires Enter to the same accept path as its Accept button', () => {
  const src = readFileSync(new URL('./SpellPicker.vue', import.meta.url), 'utf8')
  const { descriptor } = parse(src)
  const script = descriptor.scriptSetup.content
  const template = descriptor.template.content
  assert.match(script, /function take\(\) \{ acceptPick\(/)
  assert.match(script, /usePickerKeys\(\{ search, list, accept: take \}\)/)
  assert.match(template, /<q-btn color="primary" no-caps label="Accept" :disable="!canAccept" @click="take" \/>/)
})
