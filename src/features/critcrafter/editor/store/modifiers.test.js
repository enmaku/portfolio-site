import test, { before, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { loadBundleFromDisk } from '../rules/bundleFromDisk.js'
import { rules } from '../rules/rules.js'
import { state, engine, openPreset, setModifier } from './index.js'
import { modDraft } from '../shell/modDraft.js'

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

// #881: the Edit modifier dialog previews the number it is about to save. A typed fraction is cut before it is previewed, so the
// stat ends where the dialog said; a 0 that removes the modifier warns about the note it cannot keep.
test('the dialog previews the number it saves, a typed fraction included', () => {
  const before = engine.value.byKey['save:will'].value
  const draft = modDraft(1.5, '')
  setModifier('save:will', draft.amount, 'Will', undefined, draft.note)
  assert.equal(engine.value.byKey['save:will'].value, before + 1, 'previewed 1, saved 1')
  const zero = modDraft(0, 'table ruling')
  setModifier('save:will', zero.amount, 'Will', undefined, zero.note)
  assert.deepEqual(state.overrides, [], 'a 0 removes the modifier')
  assert.deepEqual(zero.warnings, ['A 0 modifier is removed, so this note is not kept.'], 'and the dialog says the note goes with it')
})

// #878: the sheet marks the numbers a custom modifier changed. Saves and skills were marked; AC, HP, Speed, Perception, Class DC and
// Strikes read as calculated. Every row says it, so every surface can show the same mark.
test('every stat a custom modifier changes says so, whatever the surface', () => {
  const strike = engine.value.weapons[0].key
  const keys = ['ac', 'hp', 'speed', 'perception', 'class-dc', 'save:will', 'skill:athletics', strike]
  for (const key of keys) setModifier(key, 1, engine.value.byKey[key].label)
  for (const key of keys) assert.equal(engine.value.byKey[key].custom, true, `${key} carries the mark`)
  assert.equal(engine.value.byKey['save:fortitude'].custom, false, 'a stat no modifier changed carries none')
  setModifier('ac', 0, 'Armor Class')
  assert.equal(engine.value.byKey.ac.custom, false, 'the mark goes when the modifier does')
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

// #1041: the damage modifier dialog shows the full damage, previewing the flat part it is about to save.
test('a damage modifier\'s row says the full damage with any flat part, for a Strike and a pet\'s attack', () => {
  const { dmgKey } = engine.value.byKey[engine.value.weapons.find((w) => w.name === 'Dagger').key]
  assert.equal(engine.value.byKey[dmgKey].damageWith(0), '1d4 piercing')
  assert.equal(engine.value.byKey[dmgKey].damageWith(4), '1d4+4 piercing')
  const jaws = engine.value.byKey['pet:companion:strike-damage:unarmed:jaws']
  assert.equal(jaws.damageWith(jaws.value), '1d8+2 piercing')
  assert.equal(jaws.damageWith(-1), '1d8-1 piercing')
})
