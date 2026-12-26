import test, { before, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { loadBundleFromDisk } from '../rules/bundleFromDisk.js'
import { rules } from '../rules/rules.js'
import { state, engine, openPreset, setModifier } from './index.js'

before(async () => { rules.bundle.value = await loadBundleFromDisk() })
beforeEach(() => openPreset('levelup', 'Pip'))

const custom = (lines) => lines.filter((l) => l.override).map((l) => [l.label, l.v ?? l.text, l.note])

test('a new modifier replaces the stat\'s old one, and its line carries the note', () => {
  const before = engine.value.byKey.ac.value
  setModifier('ac', 2, 'Armor Class', undefined, 'table ruling')
  setModifier('ac', -1, 'Armor Class', undefined, 'cursed ring')
  assert.equal(engine.value.byKey.ac.value, before - 1)
  assert.deepEqual(custom(engine.value.byKey.ac.lines), [['Custom modifier', -1, 'cursed ring']])
  assert.deepEqual(state.overrides, [{ stat: 'ac', delta: -1, label: null, note: 'cursed ring' }])
  setModifier('ac', 0, 'Armor Class')
  assert.equal(engine.value.byKey.ac.value, before)
  assert.deepEqual(state.overrides, [])
})

test('a weapon\'s damage takes its own modifier, with its own Breakdown line', () => {
  const [{ key }] = engine.value.weapons
  const attack = engine.value.byKey[key]
  const damage = attack.dmgKey
  const was = { atk: attack.value, flat: engine.value.byKey[damage].value }
  setModifier(damage, 2, engine.value.byKey[damage].label, undefined, 'flaming oil')
  const row = engine.value.byKey[key]
  assert.equal(row.value, was.atk)
  assert.equal(engine.value.byKey[damage].value, was.flat + 2)
  assert.deepEqual(custom(row.dmgLines), [['Custom modifier', '+2', 'flaming oil']])
  setModifier(key, 1, row.label)
  assert.equal(engine.value.byKey[key].value, was.atk + 1)
  assert.equal(engine.value.byKey[damage].value, was.flat + 2)
})
