// The rune screens' own words over the engine's actions, and a rune moved between items.
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadBundleFromDisk } from '../rules/bundleFromDisk.js'
import { rules } from '../rules/rules.js'
import { state, apply, view, openPreset, engine } from '../store/index.js'
import { etch, choices, swapProps, transfer, toStone, find, removeRune, stonePlan, targets, runeName, fundFx, hasUpgrade } from './runes.js'
import { propStatus, takesRunes, fundName } from './runeRules.js'
import { RUNES } from './runeData.js'

rules.bundle.value = await loadBundleFromDisk()
openPreset('new', '')
apply({ type: 'setLevel', level: 16 })
apply({ type: 'setMoney', money: { pp: 0, gp: 30000, sp: 0, cp: 0 } })
for (const [uid, item] of [['a', 'equipment:longsword'], ['b', 'equipment:longsword']]) apply({ type: 'addItem', uid, item })
const stored = (uid) => view.value.character.inventory.items.find((it) => it.uid === uid)?.runes

test('the rune list is the rules bundle’s', () => {
  assert.equal(RUNES.weapon.pot[2].name, '+2 weapon potency')
  assert.equal(RUNES.weapon.pot[2].price, 93500)
  assert.equal(RUNES.shield.reinf[1].name, 'Minor reinforcing')
  assert.ok(RUNES.armor.props.some((r) => r.name === 'Greater energy-resistant' && r.base === 'Energy-resistant'))
})

test('the striking picker names each tier’s own weapon damage dice', () => {
  assert.deepEqual(RUNES.weapon.str.slice(1).map((r) => [r.name, r.dice, r.fx]), [
    ['Striking', 2, 'A striking rune stores destructive magic in the weapon, increasing the weapon damage dice it deals to two instead of one.'],
    ['Greater striking', 3, 'A striking rune stores destructive magic in the weapon, increasing the weapon damage dice it deals to three instead of one.'],
    ['Major striking', 4, 'A striking rune stores destructive magic in the weapon, increasing the weapon damage dice it deals to four instead of one.'],
  ])
})

test('a rune is bought, picked from a list with reasons, swapped and removed', () => {
  assert.ok(etch(find('a'), 'pot', 1))
  etch(find('a'), 'props', 'Flaming', 'free')
  etch(find('a'), 'props', 'Frost', 'free')
  assert.deepEqual(propStatus(find('a')).map((r) => [r.name, r.status]), [['Flaming', 'active'], ['Frost', 'dormant']])
  swapProps(find('a'), 1, 0)
  assert.deepEqual(find('a').runes.props, ['Frost', 'Flaming'])
  removeRune(find('a'), 'props', 1)
  assert.deepEqual(stored('a'), { potency: 1, property: [{ id: 'equipment:frost', name: 'Frost' }] })
  const returning = choices(find('a'), 'props', null, 'buy').find((c) => c.name === 'Returning')
  assert.equal(returning.why, 'Thrown weapons only')
  assert.equal(choices(find('a'), 'pot', null, 'buy').find((c) => c.value === 2).cost, 90000)
})

test('a rune moves to another item and into a runestone, and stays saved', () => {
  transfer(find('a'), 'props', 0, find('b'))
  assert.deepEqual(stored('a'), { potency: 1 })
  assert.deepEqual(stored('b'), { property: [{ id: 'equipment:frost', name: 'Frost' }] })
  toStone(find('a'), 'pot', null)
  const stone = state.gear.find((g) => g.stone)
  assert.deepEqual([stone.name, stone.stone], ['Runestone (+1 weapon potency)', { k: 'weapon', slot: 'pot', value: 1 }])
  assert.equal(stored(stone.uid).property[0].id, 'equipment:weapon-potency-1')
  transfer(stone, 'pot', null, find('b'))
  assert.deepEqual([stored('b').potency, state.gear.some((g) => g.stone)], [1, false])
})

test('the transfer dialog reads its targets and fees from the engine', () => {
  assert.equal(stonePlan(find('b'), 'pot', null).cp, 650)
  assert.deepEqual(targets(find('b'), 'pot', null).map((r) => [r.uid, r.cp]), [['a', 350]])
})

test('a weapon’s damage block explains its dice and each rune’s damage', () => {
  apply({ type: 'addItem', uid: 'c', item: 'equipment:longsword' })
  etch(find('c'), 'pot', 1, 'free')
  etch(find('c'), 'str', 1, 'free')
  etch(find('c'), 'props', 'Flaming', 'free')
  etch(find('c'), 'props', 'Frost', 'free')
  const lines = engine.value.weapons.find((w) => w.item.uid === 'c').dmg
  const block = engine.value.byKey['strike:c'].dmgLines
  assert.equal(lines, '2d8 slashing + 1d6 fire')
  assert.deepEqual(block.map((l) => [l.text, l.label, !!l.struck]), [['2d8', 'Striking rune', false], ['+1d6 fire', 'Flaming rune', false], ['—', 'Frost rune', true]])
})

test('the rune screens take handwraps of mighty blows as a weapon, and keep only what was added', () => {
  apply({ type: 'addItem', uid: 'w', item: 'equipment:handwraps-of-mighty-blows' })
  assert.ok(takesRunes(find('w')))
  etch(find('w'), 'str', 1, 'free')
  etch(find('w'), 'props', 'Flaming', 'free')
  assert.deepEqual(stored('w'), { striking: 1, property: [{ id: 'equipment:flaming', name: 'Flaming' }] })
})

// F-runes-14 (#951): Blackaxe's +4 is past the last potency rune, so the screens name it without one.
test('a built-in +4 potency is named on the board', () => {
  apply({ type: 'addItem', uid: 'axe', item: 'equipment:blackaxe' })
  const { pot, str } = find('axe').runes
  assert.deepEqual([pot, str], [4, 3])
  assert.equal(runeName('weapon', 'pot', pot), '+4 weapon potency')
  assert.equal(fundName('weapon', 'pot', pot), '+4 weapon potency')
  assert.equal(fundFx('weapon', 'pot', pot), '+4 item bonus to attack · 4 property-rune slots')
  assert.equal(hasUpgrade('weapon', 'pot', pot), false)
  // Nothing below the built-in rune can replace it, and asking doesn't throw.
  assert.ok(choices(find('axe'), 'pot').every((c) => c.whys.length))
})
