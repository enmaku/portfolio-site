// #905: the dormant-rune notice keeps every item whose runes newly went dormant, across level changes as well as within one.
import test from 'node:test'
import assert from 'node:assert/strict'
import { nextTick } from 'vue'
import { loadBundleFromDisk } from '../rules/bundleFromDisk.js'
import { rules } from '../rules/rules.js'
import { apply, openPreset } from '../store/index.js'
import { gs } from '../gear/gear.js'
import { etch, find } from './runes.js'
import { dorm, startDormWatch, dormItems, dormWords, showDormRunes } from './dorm.js'

rules.bundle.value = await loadBundleFromDisk()

function open(items) {
  gs.runes = null; dorm.notice = null; dorm.queue = []
  openPreset('new', '')
  apply({ type: 'setLevel', level: 20 })
  apply({ type: 'setVariant', key: 'abp', on: true })
  for (const [uid, item, props] of items) {
    apply({ type: 'addItem', uid, item })
    for (const name of props) etch(find(uid), 'props', name, 'free')
  }
}

const both = [['plate', 'equipment:full-plate', ['Slick', 'Ready', 'Antimagic']], ['sword', 'equipment:longsword', ['Flaming', 'Frost']]]

test('two items’ runes going dormant in one level change name both and open both tabs', async () => {
  open(both)
  const stop = startDormWatch()
  try {
    apply({ type: 'setLevel', level: 9 }); await nextTick()
    assert.deepEqual(dorm.notice, ['plate', 'sword'])
    const items = dormItems(dorm.notice)
    assert.deepEqual(dormWords(items), { message: 'Runes went dormant on 2 items', caption: 'Full Plate: Ready, Antimagic · Longsword: Frost' })
    showDormRunes(items.map((g) => g.uid))
    assert.deepEqual([dorm.queue, gs.runes], [['plate', 'sword'], 'plate'])
  } finally { stop() }
})

test('a later item’s dormant runes join the open notice instead of replacing the earlier item', async () => {
  open(both)
  const stop = startDormWatch()
  try {
    for (let level = 19; level >= 9; level--) { apply({ type: 'setLevel', level }); await nextTick() }
    assert.deepEqual(dorm.notice, ['plate', 'sword'])
    const items = dormItems(dorm.notice)
    assert.deepEqual(dormWords(items), { message: 'Runes went dormant on 2 items', caption: 'Full Plate: Ready, Antimagic · Longsword: Frost' })
    showDormRunes(items.map((g) => g.uid))
    assert.deepEqual([dorm.queue, gs.runes], [['plate', 'sword'], 'plate'])
  } finally { stop() }
})

test('one item going dormant keeps the single-item notice', async () => {
  open([both[0]])
  const stop = startDormWatch()
  try {
    apply({ type: 'setLevel', level: 17 }); await nextTick()
    assert.deepEqual(dorm.notice, ['plate'])
    const items = dormItems(dorm.notice)
    assert.deepEqual(dormWords(items), { message: 'Runes went dormant on your full plate', caption: 'Antimagic' })
    showDormRunes(items.map((g) => g.uid))
    assert.deepEqual([dorm.queue, gs.runes], [['plate'], 'plate'])
  } finally { stop() }
})
