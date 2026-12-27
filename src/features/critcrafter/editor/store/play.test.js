import test, { before, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { loadBundleFromDisk } from '../rules/bundleFromDisk.js'
import { rules } from '../rules/rules.js'
import { state, openPreset, writeSaved, openSaved, curHp, maxHp, tempHp, undo, redo, changes, apply, setPick, slotById, shieldHp, changeShieldHp } from './index.js'
import { applyHp, restAll, setCond, removeCond, takeOffer, hpOf } from '../conditions/condActions.js'
import { highlight } from '../conditions/condPick.js'
import { sp, castSlot, byKey } from '../spells/spells.js'

before(async () => { rules.bundle.value = await loadBundleFromDisk() })
beforeEach(() => { openPreset('levelup', 'Pip') })

const REST = { kind: '8h', label: '8 h' }

test('hit points, a rest and their undo, and a rest gives back spell marks with it', () => {
  const max = maxHp()
  const edits = changes.edit
  applyHp('self', 'temp', 3)
  applyHp('self', 'damage', 20)
  assert.deepEqual([curHp(), tempHp()], [max - 17, 0])
  const caster = sp.casters[0]
  castSlot(caster, 1)
  const toast = restAll(REST)
  const back = curHp() - (max - 17)
  assert.ok(back > 0)
  assert.equal(toast.message, `8 h: +${back} HP, spell slots refilled`)
  assert.deepEqual(byKey(caster.key).used, {})
  undo()
  assert.deepEqual([curHp(), byKey(caster.key).used], [max - 17, { 1: 1 }])
  redo()
  assert.deepEqual([curHp(), byKey(caster.key).used], [max - 17 + back, {}])
  assert.equal(changes.edit, edits, 'play is no edit')
})

test('play and edits share one history, and only an edit counts as one', () => {
  const { edit, play } = changes
  applyHp('self', 'damage', 5)
  apply({ type: 'setDetails', name: 'Ada' })
  assert.deepEqual([changes.edit - edit, changes.play - play], [1, 1])
  undo(); undo()
  assert.deepEqual([curHp(), changes.edit - edit, changes.play - play], [maxHp(), 2, 2])
})

test('drained costs HP as it lowers the maximum, and current HP stays when it lifts', () => {
  const max = maxHp(); const level = state.level
  setCond('self', 'drained', 2)
  assert.deepEqual([curHp(), maxHp()], [max - 2 * level, max - 2 * level])
  restAll(REST) // drained goes down by 1: the maximum rises, current HP stays
  assert.deepEqual([curHp(), maxHp()], [max - 2 * level, max - level])
  removeCond('self', state.conds.self[0])
  assert.deepEqual([curHp(), maxHp()], [max - 2 * level, max])
  undo()
  assert.deepEqual([curHp(), maxHp(), state.conds.self.length], [max - 2 * level, max - level, 1])
})

test('0 HP offers dying without applying it', () => {
  applyHp('self', 'damage', 999)
  assert.deepEqual([curHp(), state.conds.self], [0, []])
  takeOffer(state.offer.options[0])
  assert.ok(state.conds.self.some((c) => c.id === 'dying'))
})

test('a pet has its own HP', () => {
  const { max } = hpOf('companion'); const own = curHp()
  applyHp('companion', 'damage', 7)
  assert.deepEqual([hpOf('companion').cur, curHp()], [max - 7, own])
  restAll({ kind: 'extended', label: 'Extended' })
  assert.equal(hpOf('companion').cur, max)
})

test('conditions reach the table state as plain data the table can be cloned from', () => {
  // The picker's list comes from the store, which is reactive; structuredClone cannot take a proxy (#808).
  setCond('self', 'frightened', 1)
  setCond('self', 'clumsy', 1)
  const stored = writeSaved({ id: '22222222-2222-4222-8222-222222222222', now: '2027-01-01T00:00:00Z' })
  assert.deepEqual(stored.table.play.conditions.self.map((c) => c.id), ['frightened', 'clumsy'])
})

test('the picker applies the row it highlights, with the value typed after the search (#941)', () => {
  // Enter applies the picker's highlight: the search's first row, or the row clicked under that search.
  const apply = (text, n, firstId) => setCond('self', highlight({ text, firstId, picked: { id: null, text: '' } }), n || 1)
  const shown = () => state.conds.self.map((c) => [c.id, c.value])
  // Clumsy is the empty picker's first row, and searching "clumsy" leaves it there.
  apply('clumsy', null, 'clumsy')
  assert.deepEqual(shown(), [['clumsy', 1]])
  apply('clumsy', 2, 'clumsy')
  assert.deepEqual(shown(), [['clumsy', 2]], 'a value after the search replaces it')
  // #940's ranking puts Frightened first for "fri".
  apply('fri', 2, 'frightened')
  assert.deepEqual(shown(), [['clumsy', 2], ['frightened', 2]])
})

test('a saved character reopens with its table state', () => {
  applyHp('self', 'damage', 9)
  setPick(slotById('class'), 'Wizard')
  const stored = writeSaved({ id: '11111111-1111-4111-8111-111111111111', now: '2027-01-01T00:00:00Z' })
  const hp = curHp()
  openPreset('new', '')
  openSaved(JSON.parse(JSON.stringify(stored)))
  assert.equal(curHp(), hp)
})

test('a shield takes damage and repair to its maximum, breaks at BT, and both are kept when saved (#1053)', () => {
  apply({ type: 'addItem', uid: 'steel', item: 'equipment:steel-shield' })
  const steel = () => shieldHp('steel')
  assert.deepEqual(steel(), { hp: 20, max: 20, bt: 10, hardness: 5, broken: false })
  const { edit } = changes
  changeShieldHp('steel', 'damage', 9)
  assert.deepEqual([steel().hp, steel().broken], [11, false])
  changeShieldHp('steel', 'damage', 1)
  assert.deepEqual([steel().hp, steel().broken], [10, true])
  assert.equal(changes.edit, edit, 'play is no edit')

  const stored = writeSaved({ id: '33333333-3333-4333-8333-333333333333', now: '2027-01-01T00:00:00Z' })
  openPreset('new', '')
  openSaved(JSON.parse(JSON.stringify(stored)))
  assert.deepEqual([steel().hp, steel().broken], [10, true])

  changeShieldHp('steel', 'repair', 99)
  assert.deepEqual([steel().hp, steel().broken], [20, false])
  undo()
  assert.equal(steel().hp, 10)
})
