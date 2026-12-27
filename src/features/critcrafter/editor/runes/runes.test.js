// The rune screens' own words over the engine's actions, and a rune moved between items.
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadBundleFromDisk } from '../rules/bundleFromDisk.js'
import { rules } from '../rules/rules.js'
import { state, apply, view, openPreset, engine, setPick, slotById, setLevel } from '../store/index.js'
import { etch, choices, swapProps, transfer, toStone, find, removeRune, stonePlan, targets, fundActions, transferWhat, runeName, fundFx, hasUpgrade } from './runes.js'
import { propStatus, builtInProps, armamentProps, offersPropSlot, slotCount, takesRunes, isBuiltInFund, fundName } from './runeRules.js'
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

test('a specific magic item lists the property rune it comes with as built in, and offers no empty slot beside it', () => {
  for (const [uid, item] of [['blade', 'equipment:searing-blade'], ['flash', 'equipment:storm-flash'], ['bow', 'equipment:spiritsight-crossbow'], ['hammer', 'equipment:sky-hammer'], ['plain', 'equipment:longsword']]) apply({ type: 'addItem', uid, item })
  assert.deepEqual(builtInProps(find('blade')).map((x) => [x.name, x.builtin, x.status]), [['Flaming', true, 'active']])
  assert.deepEqual(builtInProps(find('flash')).map((x) => x.name), ['Shock'])
  assert.deepEqual(builtInProps(find('bow')).map((x) => x.name), ['Ghost touch'])
  assert.deepEqual(builtInProps(find('hammer')).map((x) => x.name), ['Flaming', 'Shock'])
  assert.match(builtInProps(find('blade'))[0].def.fx, /1d6 fire damage/)
  // The rune is part of the item, not the character's to move or remove.
  assert.deepEqual(propStatus(find('blade')), [])
  assert.equal(offersPropSlot(find('blade')), false)
  // An ordinary item keeps its empty slots, and has nothing built in.
  etch(find('plain'), 'pot', 1, 'free')
  assert.deepEqual([slotCount(find('plain')), builtInProps(find('plain')), offersPropSlot(find('plain'))], [1, [], true])
})

test('a built-in fundamental rune is marked built in and offers no Move or Remove; an etched one keeps its menu', () => {
  for (const [uid, item] of [['sb', 'equipment:searing-blade'], ['hw', 'equipment:handwraps-of-mighty-blows'], ['plain2', 'equipment:longsword']]) apply({ type: 'addItem', uid, item })
  assert.deepEqual([isBuiltInFund(find('sb'), 'pot'), isBuiltInFund(find('sb'), 'str')], [true, true])
  assert.deepEqual(fundActions(find('sb'), 'pot'), { upgrade: true, move: false, remove: false })
  assert.deepEqual([isBuiltInFund(find('hw'), 'pot'), fundActions(find('hw'), 'pot')], [true, { upgrade: true, move: false, remove: false }])
  // A rune etched on an ordinary item keeps the whole menu.
  etch(find('plain2'), 'pot', 1, 'free')
  assert.deepEqual([isBuiltInFund(find('plain2'), 'pot'), fundActions(find('plain2'), 'pot')], [false, { upgrade: true, move: true, remove: true }])
  // A higher tier etched over a built-in rune is the character's own, so it can still be moved or removed.
  etch(find('hw'), 'pot', 2, 'free')
  assert.deepEqual([isBuiltInFund(find('hw'), 'pot'), fundActions(find('hw'), 'pot')], [false, { upgrade: true, move: true, remove: true }])
})

test('the Move dialog says a specific weapon already has its built-in rune, and an empty slot still reads empty', () => {
  for (const [uid, item] of [['major', 'equipment:longsword'], ['searing', 'equipment:searing-blade'], ['plain3', 'equipment:longsword']]) apply({ type: 'addItem', uid, item })
  etch(find('major'), 'str', 3, 'free')
  const rows = targets(find('major'), 'str', null)
  const row = (uid) => rows.find((r) => r.uid === uid)
  assert.equal(transferWhat(row('searing'), 'str'), 'Replaces its built-in Greater striking')
  assert.equal(transferWhat(row('plain3'), 'str'), 'Its slot is empty')
})

test('a champion’s blessed armament rune shows on the weapon, beside its property runes and without hiding their slots', () => {
  openPreset('new', '')
  for (const [slot, value] of [['ancestry', 'Human'], ['heritage', 'Versatile Human'], ['background', 'Farmhand'], ['class', 'Champion']]) setPick(slotById(slot), value)
  for (const [slot, value] of [
    ['granted:class:deity-champion', 'Sarenrae'], ['class:deity-champion#sanctification', 'holy'], ['granted:class:cause', 'Justice'],
    ['class:devotion-spells#devotionSpell', 'Lay on Hands'],
    ['boosts-1', { ancestry: ['str', 'con'], background: ['con'], backgroundFree: ['str'], class: ['str'], free: ['str', 'con', 'wis', 'cha'] }],
  ]) setPick(slotById(slot), value)
  setLevel(5)
  setPick(slotById('granted:class:blessing-of-the-devoted'), 'Blessed Armament')
  for (const [uid, item] of [['sword', 'equipment:longsword'], ['plain', 'equipment:longsword']]) apply({ type: 'addItem', uid, item })
  setPick(slotById('daily:armament'), 'sword')
  setPick(slotById('daily:armament-rune'), 'equipment:ghost-touch')

  const sword = find('sword')
  assert.equal(armamentProps(sword).map((x) => x.name).join(), 'Ghost touch')
  assert.deepEqual(builtInProps(sword), [])
  assert.equal(offersPropSlot(sword), true)
  assert.deepEqual([slotCount(sword), propStatus(sword)], [0, []])
  // The plain longsword is unchanged.
  assert.deepEqual(armamentProps(find('plain')), [])
  etch(sword, 'pot', 1, 'free')
  etch(sword, 'props', 'Flaming', 'free')
  assert.deepEqual(propStatus(sword).map((x) => x.name), ['Flaming'])
  assert.deepEqual(state.gear.find((g) => g.uid === 'sword').runes.props, ['Flaming'])
  assert.deepEqual(stored('sword').property.map((r) => r.id), ['equipment:flaming'])
  assert.equal(armamentProps(sword).map((x) => x.name).join(), 'Ghost touch')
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

test('each potency, resilient and reinforcing row in a picker states its bonus, also when it is ineligible', () => {
  for (const [uid, item] of [['bonus-mail', 'equipment:chain-mail'], ['bonus-shield', 'equipment:steel-shield']]) apply({ type: 'addItem', uid, item })
  const captions = (uid, slot) => choices(find(uid), slot, null, 'free').map((r) => r.caption.split(' · ').filter((part) => !r.whys.some((w) => w.text === part)).join(' · '))
  assert.deepEqual(captions('bonus-mail', 'pot'), ['+1 item bonus to AC · 1 property-rune slot', '+2 item bonus to AC · 2 property-rune slots', '+3 item bonus to AC · 3 property-rune slots'])
  assert.deepEqual(captions('bonus-mail', 'str'), ['+1 item bonus to saves', '+2 item bonus to saves', '+3 item bonus to saves'])
  const shield = captions('bonus-shield', 'reinf')
  assert.equal(shield.length, 6)
  assert.equal(shield[0], 'Hardness +3, HP +44 (up to 8 and 64)')
  assert.equal(new Set(shield).size, 6)
  const refused = choices(find('bonus-mail'), 'pot', null, 'buy').find((r) => r.why)
  assert.ok(refused.caption.startsWith('+') && refused.caption.endsWith(refused.why), refused.caption)
})
