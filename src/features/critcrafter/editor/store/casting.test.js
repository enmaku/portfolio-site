// The Spells tab's model on the engine's casters (#737): rows made from the engine, and what is done to them going back to it.
import test, { before } from 'node:test'
import assert from 'node:assert/strict'
import { loadBundleFromDisk } from '../rules/bundleFromDisk.js'
import { rules } from '../rules/rules.js'
import { openPreset, writeSaved, openSaved, undo, state, engine } from './index.js'
import { byKey, issuesOf, togglePrepared, setAdjust, setSpell, removeFromBook, slotCount, stats } from '../spells/spells.js'

before(async () => { rules.bundle.value = await loadBundleFromDisk() })
const wizard = () => byKey('class:wizard')

test('the sample wizard comes with its spellbook, prepared spells and finished spell steps', () => {
  openPreset('levelup', 'Pip')
  assert.deepEqual(state.slots.filter((s) => s.kind === 'spells' && s.level <= 5).map((s) => s.status), Array(5).fill('ok'))
  assert.deepEqual([wizard().prep[1], wizard().cantrips.length, slotCount(wizard(), 3)], [['Force Barrage', 'Grease', 'Mystic Armor'], 5, 3])
  assert.equal(stats(wizard(), engine.value).dc, engine.value.byKey['spell-dc:class:wizard'].value)
  assert.ok(issuesOf(wizard()).includes('1 cantrip not prepared'), issuesOf(wizard()))
})

test('preparing, slot modifiers and the spellbook go through the engine, undo and are saved', () => {
  openPreset('levelup', 'Pip')
  togglePrepared(wizard(), 'Sure Strike')
  assert.ok(wizard().prep[1].includes('Sure Strike'))
  undo()
  assert.ok(!wizard().prep[1].includes('Sure Strike'))
  togglePrepared(wizard(), 'Grease')
  setSpell({ key: 'class:wizard', list: 'book', rank: null }, 'Command')
  removeFromBook(wizard(), 'Web')
  setAdjust(wizard(), 1, 1)
  assert.equal(slotCount(wizard(), 1), 5)
  openSaved(writeSaved({ id: '00000000-0000-4000-8000-000000000737', name: 'Pip', now: '2026-12-25T00:00:00.000Z' }))
  assert.deepEqual([wizard().prep[1], wizard().book.includes('Command'), wizard().book.includes('Web'), slotCount(wizard(), 1)], [['Force Barrage', 'Mystic Armor'], true, false, 5])
  assert.equal(byKey('class:wizard'), wizard())
})
