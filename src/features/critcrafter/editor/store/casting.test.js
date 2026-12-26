// The Spells tab's model on the engine's casters (#737): rows made from the engine, and what is done to them going back to it.
import test, { before } from 'node:test'
import assert from 'node:assert/strict'
import { loadBundleFromDisk } from '../rules/bundleFromDisk.js'
import { rules } from '../rules/rules.js'
import { openPreset, writeSaved, openSaved, undo, state, engine, apply } from './index.js'
import { byKey, issuesOf, togglePrepared, setAdjust, setSpell, removeFromBook, slotCount, stats, removeSpell, toggleSignature, isSignature, isLocked, isGranted, casterRanks, sp, addSource, updateSource, deleteSource, cycleCharges, cycleWand } from '../spells/spells.js'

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

test('a sorcerer’s repertoire, signature spells and slot modifiers go through the engine and are saved', () => {
  openPreset('new', 'Ilse')
  apply({ type: 'choose', slot: 'class', value: 'class:sorcerer' })
  apply({ type: 'choose', slot: 'granted:class:bloodline', value: 'classFeature:bloodline-imperial' })
  apply({ type: 'setLevel', level: 3 })
  const sorc = () => byKey('class:sorcerer')
  assert.deepEqual([sorc().cantrips, sorc().rep[1], sorc().rep[2], casterRanks(sorc())], [['Detect Magic'], ['Force Barrage'], ['Dispel Magic'], [1, 2]])
  assert.ok(isGranted(sorc(), 2, 'Dispel Magic'))

  setSpell({ key: 'class:sorcerer', list: 'cantrips' }, 'Light')
  setSpell({ key: 'class:sorcerer', list: 'cantrips', idx: sorc().cantrips.indexOf('Light') }, 'Shield')
  setSpell({ key: 'class:sorcerer', list: 'rep', rank: 1 }, 'Grease')
  setSpell({ key: 'class:sorcerer', list: 'rep', rank: 2 }, 'Grease')
  toggleSignature(sorc(), 1, 'Grease')
  setAdjust(sorc(), 1, 1)
  openSaved(writeSaved({ id: '00000000-0000-4000-8000-000000000738', name: 'Ilse', now: '2026-12-26T00:00:00.000Z' }))
  assert.deepEqual([sorc().cantrips, sorc().rep[1], sorc().rep[2], slotCount(sorc(), 1)], [['Detect Magic', 'Shield'], ['Force Barrage', 'Grease'], ['Dispel Magic', 'Grease'], 5])
  assert.ok(isSignature(sorc(), 1, 'Grease') && !isSignature(sorc(), 2, 'Grease'))

  removeSpell(sorc(), 'rep', 2, sorc().rep[2].indexOf('Grease'))
  toggleSignature(sorc(), 1, 'Grease')
  assert.deepEqual([sorc().rep[1], sorc().rep[2], isSignature(sorc(), 1, 'Grease')], [['Force Barrage', 'Grease'], ['Dispel Magic'], false])
})

test('wizard and sorcerer dedications are sources of their own on the Spells tab', () => {
  openPreset('new', 'Bram')
  apply({ type: 'choose', slot: 'class', value: 'class:fighter' })
  apply({ type: 'setLevel', level: 6 })
  apply({ type: 'choose', slot: 'class-2', value: 'feat:wizard-dedication' })
  apply({ type: 'choose', slot: 'class-4', value: 'feat:basic-wizard-spellcasting' })
  apply({ type: 'choose', slot: 'class-6', value: 'feat:sorcerer-dedication' })
  apply({ type: 'choose', slot: 'granted:class-6', value: 'classFeature:bloodline-imperial' })
  const wiz = () => byKey('archetype:wizard')
  const sorc = () => byKey('archetype:sorcerer')
  assert.deepEqual([wiz().kind, wiz().type, casterRanks(wiz()), sorc().kind, sorc().type, casterRanks(sorc())], ['archetype', 'prepared', [1, 2], 'archetype', 'spontaneous', []])
  setSpell({ key: 'archetype:wizard', list: 'book', rank: null }, 'Grease')
  togglePrepared(wiz(), 'Grease')
  setSpell({ key: 'archetype:sorcerer', list: 'cantrips' }, 'Light')
  assert.deepEqual([wiz().prep[1], sorc().cantrips, wiz().cantrips], [['Grease'], ['Light'], []])
})

test('the sample’s wands make a section, and a source of your own is added, used, saved and deleted', () => {
  openPreset('import', 'Ezren')
  assert.deepEqual(byKey('wands').spells.map((x) => x.n).sort(), ['Force Barrage', 'Sure Strike'])
  cycleWand(byKey('wands').spells[0])
  assert.equal(byKey('wands').spells[0].used, 1)
  addSource({ name: 'Scroll case', kind: 'uses', tradition: 'divine', abil: 'Wis', charges: 2 })
  setSpell({ key: 'custom:1', list: 'item' }, 'Heal')
  updateSource(byKey('custom:1'), { name: 'Case', tradition: 'divine', abil: 'Wis', charges: 3 })
  cycleCharges(byKey('custom:1'))
  openSaved(writeSaved({ id: '00000000-0000-4000-8000-000000000741', name: 'Ezren', now: '2026-12-26T00:00:00.000Z' }))
  const mine = byKey('custom:1')
  assert.deepEqual([mine.name, mine.charges, mine.spent, mine.spells.map((x) => x.n)], ['Case', 3, 1, ['Heal']])
  assert.equal(sp.casters.filter((c) => c.key === 'custom:1').length, 1)
  deleteSource(mine)
  assert.equal(byKey('custom:1'), undefined)
})

test('a spell a feat adds is a signature spell that can’t be unmarked', () => {
  openPreset('new', 'Bram')
  apply({ type: 'choose', slot: 'class', value: 'class:bard' })
  apply({ type: 'choose', slot: 'granted:class:muses', value: 'classFeature:trickster' })
  apply({ type: 'setLevel', level: 8 })
  apply({ type: 'choose', slot: 'class-8', value: 'feat:faceless-trickster' })
  const bard = () => byKey('class:bard')
  assert.ok(isSignature(bard(), 1, 'Pest Form') && isLocked(bard(), 1, 'Pest Form'))
  toggleSignature(bard(), 1, 'Pest Form')
  assert.ok(isSignature(bard(), 1, 'Pest Form'))
  assert.ok(!isLocked(bard(), 1, 'Biting Words'))
})
