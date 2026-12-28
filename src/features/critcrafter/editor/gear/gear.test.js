import test, { before, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadBundleFromDisk } from '../rules/bundleFromDisk.js'
import { rules } from '../rules/rules.js'
import { state, engine, view, openPreset, apply, proficiencyText, undo, redo, toggleEquip, toggleGrip, toggleRaise, handsInUse, isHeldItem, tableState, openSaved, writeSaved, startWalk } from '../store/index.js'
import { addItem, removeItem, sellItem, sellPrice, valueOf, coinsCp, moveItem, toggleWorn, setNick, contents, homeOf, setCoins, setCoin, containers, containerIgnores, whereOf, whereOptions, whereName, flagWhy, deleteMessage } from './gear.js'
import { catalog, itemNamed } from './catalog.js'
import { etch, toStone, transfer } from '../runes/runes.js'

before(async () => { rules.bundle.value = await loadBundleFromDisk() })
beforeEach(() => { openPreset('levelup', 'Pip'); state.notice = '' })

const row = (name) => state.gear.find((g) => g.name === name)
const strike = (name) => engine.value.weapons.find((w) => w.item.name === name)
const saved = (uid) => view.value.character.inventory.items.find((it) => it.uid === uid)
const add = (name, o) => { addItem(itemNamed(name).id, o); return state.gear.filter((g) => g.name === name).pop() }

test('the item list is the published one, without rune entries and kits', () => {
  assert.ok(catalog().length > 1000)
  assert.deepEqual([itemNamed('Longsword').price, itemNamed('Longsword').weapon.text, itemNamed('Breastplate').armor], [100, '1d8 slashing', { ac: 4, dexCap: 1, cat: 'medium' }])
  assert.equal(itemNamed('Longsword').cat, 'Weapons')
  assert.equal(catalog().some((x) => /etched/.test(x.usage) || x.name.startsWith('Flaming (')), false)
})

test('item rules text reads Foundry action glyphs as words, not letters', () => {
  assert.match(itemNamed('Sanguine Pendant').fx, /Activate—Blood's Call Free action \(concentrate\)/)
  assert.match(itemNamed('Bracers of Strength').fx, /Activate—Bear Hug 1 action \(manipulate\)/)
  assert.doesNotMatch(itemNamed('Helm of Zeal').fx, /action-glyph|<span|Activate—Rally to the Cause f\b/)
})

test('a magic wand and scroll leave out Foundry’s compendium instruction (#916)', () => {
  for (const name of ['Magic Wand (1st-Rank Spell)', 'Scroll of 1st-rank Spell']) {
    assert.doesNotMatch(itemNamed(name).fx, /drag the spell from the compendium|compendium browser into the inventory|Note: To create a scroll or wand/)
  }
  assert.match(itemNamed('Magic Wand (1st-Rank Spell)').fx, /Craft Requirements Supply a casting of the spell at the listed rank\.$/)
  assert.match(itemNamed('Scroll of 1st-rank Spell').fx, /Casting a Spell from a scroll requires holding the scroll in one hand and activating it with a Cast a Spell activity/)
})

test('the book spells "Helm of Zeal" with a small "of", and the row takes that name (#898)', () => {
  assert.deepEqual(['Helm of Zeal', 'Helm of Zeal (Greater)'].map((n) => itemNamed(n)?.name), ['Helm of Zeal', 'Helm of Zeal (Greater)'])
  assert.equal(itemNamed('Helm Of Zeal'), undefined)
  assert.equal(add('Helm of Zeal').name, 'Helm of Zeal')
})

test('taking a weapon in hand puts away what no longer fits, says so, and is table state', () => {
  assert.equal(handsInUse(), 2) // the staff, in both hands
  const [staff, dagger] = [row('Staff'), row('Dagger')]
  toggleEquip(dagger)
  assert.deepEqual([staff.on, dagger.on, handsInUse(), state.notice], [false, true, 1, 'Hands full: put away Staff'])
  // The staff stays the saved loadout: what is in hand now is beside it.
  assert.deepEqual([saved(dagger.uid).held, saved(staff.uid).held, tableState().use[dagger.uid], tableState().use[staff.uid]], [undefined, 2, { held: 1 }, { held: 0 }])
  undo()
  assert.deepEqual([row('Staff').on, row('Staff').grip, row('Dagger').on], [true, 2, false])
  redo()
  assert.equal(row('Dagger').on, true)
})

test('Chair Storage is a container, offered as where things go, that ignores the first 2 Bulk (#907)', () => {
  // The description gives no capacity, so the row shows no maximum.
  assert.deepEqual(itemNamed('Chair Storage').container, { cap: null, wornIgnores: 2, extradimensional: false })
  const chair = add('Chair Storage')
  assert.ok(containers().some((c) => c.uid === chair.uid))
  moveItem(row('Dagger'), chair.uid)
  assert.deepEqual([row('Dagger').in, contents(chair).map((c) => c.name)], [chair.uid, ['Dagger']])
  toggleWorn(chair)
  assert.equal(containerIgnores(chair), 2)
})

test('AC and the Breakdown follow the armor worn and the shield raised', () => {
  const before = engine.value.byKey.ac.value
  toggleEquip(row('Leather Armor'))
  assert.deepEqual([row("Explorer's Clothing").on, row('Leather Armor').in], [false, null])
  assert.ok(engine.value.byKey.ac.lines.some((l) => l.label === 'Leather Armor' && l.v === 1))
  toggleEquip(row("Explorer's Clothing"))
  toggleEquip(row('Steel Shield'))
  toggleRaise(row('Steel Shield'))
  assert.equal(engine.value.byKey.ac.value, before + 2)
})

test('a two-hand weapon changes grip', () => {
  assert.match(strike('Staff').dmg, /d8/)
  toggleGrip(row('Staff'))
  assert.match(strike('Staff').dmg, /d4/)
})

test('buying, selling and removing change the character and share its undo stack', () => {
  const coins = state.money.gp
  const sword = add('Longsword', { buy: true })
  assert.equal(state.money.gp, coins - 1)
  assert.equal(strike('Longsword').key, `strike:${sword.uid}`)
  assert.equal(engine.value.byKey[`strike:${sword.uid}`].value, strike('Longsword').atk)
  undo()
  assert.deepEqual([strike('Longsword'), state.money.gp], [undefined, coins])
  redo()
  sellItem(row('Longsword'))
  assert.equal(saved(sword.uid), undefined)
  removeItem(row('Backpack'))
  assert.equal(row('Bedroll').in, null)
})

test('putting an item away takes it out of hand, and wearing a container takes it out of the stash', () => {
  const pack = row('Backpack')
  moveItem(row('Staff'), pack.uid)
  assert.deepEqual([row('Staff').on, row('Staff').in, saved(row('Staff').uid).in], [false, pack.uid, pack.uid])
  moveItem(pack, 'stash')
  assert.deepEqual([saved(pack.uid).in, saved(pack.uid).worn, strike('Staff')], ['not-carried', undefined, undefined])
  toggleWorn(pack)
  assert.deepEqual([pack.in, pack.worn, contents(pack).length > 0], [null, true, true])
})

test('a wand is held from the Weapons tab', () => {
  const wand = row('Magic Wand (1st-Rank Spell)')
  assert.ok(isHeldItem(wand))
  assert.deepEqual(homeOf(wand), { tab: 'Weapons', other: true })
  toggleEquip(wand)
  assert.equal(wand.on, true)
})

test('runes still count on top of the engine numbers', () => {
  const sword = add('Longsword')
  const plain = strike('Longsword').atk
  etch(sword, 'pot', 1, 'free')
  etch(sword, 'str', 1, 'free')
  etch(sword, 'props', 'Flaming', 'free')
  assert.equal(strike('Longsword').atk, plain + 1)
  assert.match(strike('Longsword').dmg, /^2d8.* slashing \+ 1d6 fire$/)
  toStone(sword, 'pot', null, { free: true })
  const stone = state.gear.find((g) => g.stone)
  assert.equal(stone.name, 'Runestone (+1 weapon potency)')
  transfer(stone, 'pot', null, row('Dagger'))
  assert.equal(state.gear.some((g) => g.stone), false)
  assert.equal(row('Dagger').runes.pot, 1)
})

test('an item-granted Strike reads its name and traits as the books write them (#900)', () => {
  apply({ type: 'setLevel', level: 13 })
  toggleEquip(add("Lion's Shield"))
  toggleEquip(add('Unholy Plate'))
  const card = (name) => engine.value.weapons.find((w) => w.granted && w.name === name)
  const lion = card("Lion's head")
  assert.ok(lion, engine.value.weapons.map((w) => w.name).join(', '))
  assert.deepEqual(lion.traits, [])
  assert.deepEqual(card('Horns').traits, ['deadly d12', 'unholy'])
})

test('a nickname names the Strike and its Breakdown', () => {
  setNick(row('Dagger'), 'Needle')
  assert.equal(engine.value.byKey[`strike:${row('Dagger').uid}`].label, 'Needle Strike')
  assert.equal(saved(row('Dagger').uid).nickname, 'Needle')
})

test('an imported item outside the rules is kept', () => {
  openPreset('import', 'Pip')
  const horn = state.gear.find((g) => g.unsupported)
  assert.deepEqual(saved(horn.uid).item, { name: 'Gunpowder horn (Guns & Gears)', unsupported: { kind: 'item' } })
})

test('the Weapons tab says the proficiency by category, and names a carried weapon that is better', () => {
  openPreset('new')
  apply({ type: 'choose', slot: 'class', value: 'class:fighter' })
  add('Longsword')
  add('Dagger')
  assert.equal(proficiencyText(), 'Simple weapons, martial weapons, unarmed attacks: expert. Advanced weapons: trained.')
  apply({ type: 'setLevel', level: 5 })
  apply({ type: 'choose', slot: 'class:fighter-weapon-mastery#fighterWeaponMastery', value: 'sword' })
  assert.equal(proficiencyText(), 'Simple weapons, martial weapons, unarmed attacks: expert. Advanced weapons: trained. Longsword: master.')
})

test('a purchase the coins do not reach is refused and leaves the history alone', () => {
  const [coins, steps] = [coinsCp(), state.history.length]
  assert.equal(addItem(itemNamed('Full Plate').id, { qty: 2, buy: true }), false)
  assert.deepEqual([row('Full Plate'), coinsCp(), state.history.length, state.notice], [undefined, coins, steps, 'Not enough coins for Full Plate'])
})

test('a negative or empty coin entry is refused and the coin keeps its amount', () => {
  setCoins({ pp: 0, gp: 12000, sp: 0, cp: 0 })
  const steps = state.history.length
  assert.deepEqual([setCoin('gp', '-5'), state.money.gp, state.history.length], [false, 12000, steps])
  assert.deepEqual([setCoin('gp', ''), state.money.gp, state.history.length], [false, 12000, steps])
  assert.equal(state.notice, 'Coins must be a whole number, 0 or more')
  assert.deepEqual([setCoin('gp', '7'), state.money.gp], [true, 7])
})

test('the item dialog says where a worn or held item is, matching the Worn and held section (#915)', () => {
  const label = (it) => whereOptions(it).find((o) => o.value === whereOf(it))?.label
  // A worn item reads Worn and held, not Carried (loose), and its caption says worn.
  const bracers = add('Bracers of Strength')
  toggleWorn(bracers)
  assert.deepEqual([whereOf(bracers), label(bracers), whereName(bracers)], ['in-use', 'Worn and held', 'worn'])
  // A held weapon reads Worn and held; its caption says held.
  const staff = row('Staff')
  assert.deepEqual([whereOf(staff), label(staff), whereName(staff)], ['in-use', 'Worn and held', 'held'])
  // Worn armor reads Worn and held; its caption says worn.
  const armor = row("Explorer's Clothing")
  assert.deepEqual([whereOf(armor), label(armor), whereName(armor)], ['in-use', 'Worn and held', 'worn'])
  // A worn container reads Worn and held.
  const pack = row('Backpack')
  assert.deepEqual([whereOf(pack), label(pack), whereName(pack)], ['in-use', 'Worn and held', 'worn'])
  // Carried loose still reads Carried (loose), with no Worn and held option.
  const crossbow = row('Crossbow')
  assert.deepEqual([whereOf(crossbow), label(crossbow), whereName(crossbow)], [null, 'Carried (loose)', 'carried'])
  assert.equal(whereOptions(crossbow).some((o) => o.value === 'in-use'), false)
  // In a container: the container's name.
  const bedroll = row('Bedroll')
  assert.deepEqual([whereOf(bedroll), label(bedroll), whereName(bedroll)], [pack.uid, 'In Backpack', 'Backpack'])
  // Not carried: the stash option and caption.
  const tent = row('Tent (Pup)')
  assert.deepEqual([whereOf(tent), label(tent), whereName(tent)], ['stash', 'Not carried (stash)', 'Not carried'])
})

test('the item dialog reads its Where line and caption through the gear helpers', () => {
  const src = readFileSync(new URL('./ItemDialog.vue', import.meta.url), 'utf8')
  assert.match(src, /whereOptions\(/)
  assert.match(src, /whereOf\(/)
  assert.match(src, /whereName\(/)
  assert.doesNotMatch(src, /destName\(it\.in\)/)
})

test('a nickname follows the item into the pickers, history and Strikes, and clears', () => {
  setNick(row('Staff'), 'Old Faithful')
  assert.deepEqual([row('Staff').nick, strike('Staff').name, state.history.at(-1).label], ['Old Faithful', 'Old Faithful', 'Nicknamed Staff "Old Faithful"'])
  setNick(row('Staff'), '')
  assert.equal(row('Staff').nick, undefined)
})

test('a runed item sells for half its runes, and a kit is bought as what is in it', () => {
  etch(row('Dagger'), 'pot', 1, 'free')
  assert.deepEqual([valueOf(row('Dagger')).cp, sellPrice(row('Dagger'))], [3500, 1750])
  const coins = coinsCp()
  sellItem(row('Dagger'))
  assert.equal(coinsCp(), coins + 1750)
  assert.equal(addItem(itemNamed("Adventurer's Pack").id, { buy: true }), true)
  assert.deepEqual([coinsCp(), row('Flint and Steel').qty], [coins + 1750 - 150, 1])
})

test('an item the picker promised to flag is flagged on its row and in its dialog (#918)', () => {
  // The picker says an above-level or uncommon item "can still be added; it will be flagged". Genius Diadem (item 18,
  // rare) on this level-5 character is both.
  const diadem = add('Genius Diadem')
  assert.equal(flagWhy(diadem), 'Item 18, above your level · Rare: needs access from your GM')
  // Ordinary items are flagged for nothing.
  const sword = add('Longsword')
  assert.deepEqual([flagWhy(sword), flagWhy(row('Staff'))], ['', ''])
  // The level half of the flag lifts when the character reaches the item's level; the access half stays.
  apply({ type: 'setLevel', level: 18 })
  assert.equal(flagWhy(diadem), 'Rare: needs access from your GM')
  assert.equal(flagWhy(sword), '')
  // An item the rules don't have is never flagged for its level or rarity: there are none to read.
  const horn = { uid: 'x', id: null, name: 'Gunpowder horn (Guns & Gears)', unsupported: 'Gunpowder horn (Guns & Gears)' }
  assert.equal(flagWhy(horn), '')
})

test('the row mark, the item dialog and the picker all say the flag the same way', () => {
  const src = (name) => readFileSync(new URL(`./${name}`, import.meta.url), 'utf8')
  assert.match(src('GearMarks.vue'), /flagWhy\(/)
  assert.match(src('ItemDialog.vue'), /flagWhy\(/)
  // The picker's banner promises the flag with the same phrases the flag itself uses.
  const picker = src('ItemPicker.vue')
  assert.match(picker, /levelWhy\(/)
  assert.match(picker, /rarityWhy\(/)
})

test('the delete confirmation ends its contents sentence and never asks twice (#919)', () => {
  const pack = row('Backpack')
  assert.ok(contents(pack).length > 0)
  assert.equal(deleteMessage(pack), 'Delete Backpack? What is inside stays, loose. No coins come back.')
  // An empty container and a loose item ask one question, then state what does not come back.
  const spare = add('Backpack')
  assert.deepEqual([contents(spare).length, deleteMessage(spare)], [0, 'Delete Backpack? No coins come back.'])
  const sword = add('Longsword')
  assert.equal(deleteMessage(sword), 'Delete Longsword? No coins come back.')
})

test('the item dialog takes its delete confirmation from the gear helper', () => {
  const src = readFileSync(new URL('./ItemDialog.vue', import.meta.url), 'utf8')
  assert.match(src, /deleteMessage\(/)
  assert.doesNotMatch(src, /stays, loose\?/)
})

test('an item the rules bundle no longer has is marked unresolved where it lives', () => {
  const { document } = writeSaved({ id: '11111111-2222-3333-4444-555555555555', name: 'Pip', now: '2026-01-02T03:04:05.000Z' })
  document.choices.inventory.items[0].item = { id: 'equipment:sweep-lantern', name: 'Sweep Lantern' }
  openSaved({ document })
  const lantern = state.gear.find((g) => g.name === 'Sweep Lantern')
  assert.equal(lantern.unresolved, true)
  assert.equal(row('Dagger').unresolved, undefined)
})

test('an item added while the step dialog is open is kept when the step is cancelled (#1044)', () => {
  const walk = startWalk()
  const it = add('Longsword', { buy: true })
  const coins = coinsCp()
  walk.cancel()
  walk.finish()
  assert.equal(state.gear.some((g) => g.uid === it.uid), true)
  assert.equal(coinsCp(), coins)
  undo()
  assert.equal(state.gear.some((g) => g.uid === it.uid), false)
})
