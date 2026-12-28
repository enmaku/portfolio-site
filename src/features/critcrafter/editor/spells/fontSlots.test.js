// #1046 (F-spells-02): a cleric's top rank mixes plain slots with the divine font's, and the rank says which is which.
import test, { before } from 'node:test'
import assert from 'node:assert/strict'
import { loadBundleFromDisk } from '../rules/bundleFromDisk.js'
import { rules } from '../rules/rules.js'
import { openPreset, apply } from '../store/index.js'
import { byKey, rankCaption, setAdjust } from './spells.js'

before(async () => { rules.bundle.value = await loadBundleFromDisk() })

const KEY = 'class:cleric'
const cleric = (font = 'heal', deity = 'sarenrae') => {
  openPreset('new')
  const answers = {
    ancestry: 'ancestry:human', heritage: 'heritage:versatile-human', background: 'background:scholar', class: KEY,
    'granted:class:deity-cleric': `deity:${deity}`, 'granted:class:doctrine': 'classFeature:cloistered-cleric', 'class:divine-font#divineFont': font,
    'boosts-1': { ancestry: ['wis', 'con'], background: ['wis'], backgroundFree: ['dex'], free: ['wis', 'con', 'str', 'dex'] },
  }
  for (const [slot, value] of Object.entries(answers)) apply({ type: 'choose', slot, value })
  apply({ type: 'setLevel', level: 5 })
  return byKey(KEY)
}

test('the Healing font’s rank counts its slots apart and marks them Heal only', () => {
  const c = cleric()
  assert.equal(rankCaption(c, 3), '0/7 prepared · 2 slots + 5 Healing font (Heal only)')
  assert.equal(rankCaption(c, 1), '0/3 prepared')
})

test('the Harmful font’s slots are Harm only', () => {
  assert.equal(rankCaption(cleric('harm', 'asmodeus'), 3), '0/7 prepared · 2 slots + 5 Harmful font (Harm only)')
})

test('a custom modifier comes off the plain slots first', () => {
  cleric()
  setAdjust(byKey(KEY), 3, -1)
  assert.equal(rankCaption(byKey(KEY), 3), '0/6 prepared · 1 slot + 5 Healing font (Heal only)')
  setAdjust(byKey(KEY), 3, -3)
  assert.equal(rankCaption(byKey(KEY), 3), '0/4 prepared · 0 slots + 4 Healing font (Heal only)')
})
