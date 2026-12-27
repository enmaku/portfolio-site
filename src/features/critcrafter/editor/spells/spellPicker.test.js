// The spell picker's Enter and Accept share one path (F-spells-03, #956): take the staged spell and close, only when it can be taken.
import test, { before } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parse } from '@vue/compiler-sfc'
import { loadBundleFromDisk } from '../rules/bundleFromDisk.js'
import { rules } from '../rules/rules.js'
import { openPreset, apply } from '../store/index.js'
import { sp, byKey, acceptPick, addSource, setAdjust, deleteSource, noSlotsYet, NO_SLOTS_HINT, eligible, casterRanks } from './spells.js'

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

test('a custom caster with no slots yet explains itself in the picker; with slots the normal gating returns', () => {
  openPreset('new', 'Cora')
  addSource({ name: 'Hedge caster', kind: 'spontaneous', tradition: 'arcane', abil: 'Cha' })
  const c = sp.casters.find((x) => x.custom && x.type === 'spontaneous')
  assert.deepEqual(casterRanks(c), [])
  assert.equal(noSlotsYet(c, 'rep', null), true)
  assert.equal(noSlotsYet(c, 'cantrips', 0), false)
  assert.ok(eligible(c, 'rep', null, 'Force Barrage').some((w) => w.includes('above your highest slot rank')))
  setAdjust(c, 1, 1)
  const withSlots = sp.casters.find((x) => x.key === c.key)
  assert.equal(noSlotsYet(withSlots, 'rep', null), false)
  assert.deepEqual(eligible(withSlots, 'rep', null, 'Force Barrage'), [])
  deleteSource(withSlots)

  addSource({ name: 'Hedge book', kind: 'prepared', tradition: 'arcane', abil: 'Int' })
  const p = sp.casters.find((x) => x.custom && x.type === 'prepared')
  assert.equal(noSlotsYet(p, 'book', null), true)
  setAdjust(p, 1, 1)
  assert.equal(noSlotsYet(sp.casters.find((x) => x.key === p.key), 'book', null), false)
  deleteSource(byKey(p.key))
})

test('the no-slots hint says the caster has no slots and points at Spell slots', () => {
  assert.match(NO_SLOTS_HINT, /no spell slots yet/i)
  assert.match(NO_SLOTS_HINT, /Spell slots/)
})

test('the spell picker replaces its lists with the no-slots hint and offers no spells when there are no slots yet', () => {
  const src = readFileSync(new URL('./SpellPicker.vue', import.meta.url), 'utf8')
  const { descriptor } = parse(src)
  const script = descriptor.scriptSetup.content
  const template = descriptor.template.content
  assert.match(script, /const noSlots = computed\(\(\) => noSlotsYet\(c\.value, pick\.value\.list, pick\.value\.rank\)\)/)
  assert.match(script, /if \(noSlots\.value\) return \[\]/)
  assert.match(template, /<q-banner v-if="noSlots"[\s\S]*?\{\{ NO_SLOTS_HINT \}\}/)
  assert.match(template, /<div v-else class="col row no-wrap" style="min-height:0">/)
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
