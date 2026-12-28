// The vitals list under Perception (#874): a spellcasting class's DC and attack stand in it whatever the class, and a character that
// casts no spells has neither row.
import test, { before } from 'node:test'
import assert from 'node:assert/strict'
import { loadBundleFromDisk } from '../rules/bundleFromDisk.js'
import { rules } from '../rules/rules.js'
import { openPreset, apply, engine } from './index.js'

before(async () => { rules.bundle.value = await loadBundleFromDisk() })

const choose = (answers) => { for (const [slot, value] of Object.entries(answers)) apply({ type: 'choose', slot, value }) }
const ORIGIN = { ancestry: 'ancestry:human', heritage: 'heritage:versatile-human', background: 'background:scholar' }
const BOOSTS = { 'boosts-1': { ancestry: ['wis', 'con'], background: ['wis'], backgroundFree: ['dex'], free: ['wis', 'con', 'str', 'dex'] } }
const CLERIC = {
  ...ORIGIN, class: 'class:cleric', 'granted:class:deity-cleric': 'deity:sarenrae',
  'granted:class:doctrine': 'classFeature:cloistered-cleric', 'class:divine-font#divineFont': 'heal', ...BOOSTS,
}
const FIGHTER = { ...ORIGIN, class: 'class:fighter', ...BOOSTS }

test('the sample wizard lists its spell DC and attack under Perception', () => {
  openPreset('levelup', 'Pip')
  const { dcs, byKey } = engine.value
  assert.deepEqual(dcs.slice(0, 4), ['perception', 'initiative', 'spell-dc:class:wizard', 'spell-attack:class:wizard'])
  assert.deepEqual([byKey['spell-dc:class:wizard'].value, byKey['spell-attack:class:wizard'].value], [21, 11])
})

test('a cleric’s spell DC and attack stand where the wizard’s do, worked out from its Wisdom', () => {
  openPreset('new')
  choose(CLERIC)
  const { dcs, byKey, mods } = engine.value
  assert.deepEqual(dcs.slice(0, 4), ['perception', 'initiative', 'spell-dc:class:cleric', 'spell-attack:class:cleric'])
  assert.equal(mods.Wis, 4)
  assert.deepEqual([byKey['spell-dc:class:cleric'].value, byKey['spell-attack:class:cleric'].value], [17, 7])
  assert.equal(byKey['spell-dc:class:cleric'].label, 'Cleric spell DC')
})

test('a class that casts no spells has neither a spell DC nor a spell attack row', () => {
  openPreset('new')
  choose(FIGHTER)
  assert.deepEqual(engine.value.dcs, ['perception', 'initiative', 'class-dc'])
})
