// The gear, runes, coins and variant rules an export carries (#799). Two committed exports hold them: an oracle with runed
// weapons, armor and containers (many-pets-oracle), and a necromancer under automatic bonus progression (jack-necromancer9).
// The export's own faults are built by hand from one of them.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { open } from '../testing.js'

const ABP = 'pathmuncher/exports/jack-necromancer9'
const GEAR = 'pathbuilder-exports/many-pets-oracle'
const ANYA = 'pathbuilder-exports/anya'
const real = (name) => JSON.parse(readFileSync(new URL(`../../../../../docs/critcrafter/fixtures/${name}.json`, import.meta.url))).build
const copy = (name) => structuredClone(real(name))
const read = (build) => open({ pathbuilder: { build } })
const gear = (s) => s.view.gear
const named = (s, name) => gear(s).filter((g) => (g.nickname || g.name) === name)
const one = (s, name) => {
  const found = named(s, name)
  assert.equal(found.length, 1, `${name}: ${JSON.stringify(named(s, name).map((g) => g.name))}`)
  return found[0]
}
const keptNames = (s) => s.importReport.gearKept.map((k) => k.name)
const weapon = (more) => ({ name: 'Longsword', qty: 1, prof: 'martial', die: 'd8', pot: 0, str: '', mat: null, display: 'Longsword', runes: [], damageType: 'S', attack: 9, damageBonus: 0, extraDamage: [], increasedDice: false, isInventor: false, grade: '', ...more })
const armorRow = (more) => ({ name: 'Leather Armor', qty: 1, prof: 'light', pot: 0, res: '', mat: null, display: 'Leather Armor', worn: false, runes: [], grade: '', ...more })

test('the ABP export turns the rule on from its bonus types, and its potency is not stored as runes', async () => {
  const s = await read(real(ABP))
  assert.equal(s.view.character.variants.abp, true)
  assert.equal(s.view.character.variants.proficiencyWithoutLevel, undefined)
  const armor = one(s, 'Leather Armor')
  // Pathbuilder writes the rule's own +1 armor potency and resilient into the row; they are the rule's, not the item's.
  assert.equal(armor.runes, null)
  assert.deepEqual(s.view.runesOn(armor.uid).counts, { potency: 1, striking: 0, resilient: 1, reinforcing: 0 })
  // A shield's reinforcing rune is the item's, rule or no rule.
  assert.deepEqual(one(s, 'Steel Shield').runes, { reinforcing: 2 })
  assert.deepEqual(s.view.character.inventory.money, { pp: 0, gp: 15, sp: 0, cp: 0 })
})

test('a stale potency bonus beside an item bonus says nothing, as Pathbuilder leaves it after ABP is off', async () => {
  const build = copy(GEAR)
  assert.deepEqual(build.mods.Fortitude, { 'Item Bonus': 1 })
  build.mods = Object.fromEntries(Object.entries(build.mods).map(([stat, lines]) => [stat, { ...lines, 'Potency Bonus': 1 }]))
  const s = await read(build)
  assert.equal(s.view.character.variants.abp, undefined)
})

test('the gear export: runes on their items, the worn armor invested, and the unworn armor read from its label', async () => {
  const s = await read(real(GEAR))
  // The worn armor carries its own potency, resilient and property rune, and is invested because it has runes (GM Core p. 224).
  const clothes = one(s, "Explorer's Clothing")
  assert.equal(clothes.worn, true)
  assert.equal(clothes.invested, true)
  assert.deepEqual([clothes.runes.potency, clothes.runes.resilient], [1, 1])
  assert.deepEqual(clothes.runes.property.map((r) => r.name), ['Raiment'])
  // Every armor row is named after the worn armor: the unworn one is named by its label instead.
  assert.equal(named(s, "Explorer's Clothing").length, 1)
  const guard = one(s, 'Wasp Guard')
  assert.deepEqual([guard.worn, guard.invested], [false, false])
  assert.ok(keptNames(s).includes('Wasp Guard'))
})

test('runes on an item the rules lack are reported, not silently dropped', async () => {
  const s = await read(real(GEAR))
  const kept = Object.fromEntries(s.importReport.gearKept.map((k) => [k.name, k.runes]))
  assert.deepEqual(kept['Exquisite Sword Cane'], '+1 Merciful')
  assert.deepEqual(kept['Exquisite Sword Cane Sheath'], '+1 Pacifying')
  assert.deepEqual(kept['Wasp Guard'], '+1 Ready')
  assert.equal(kept['Spacious Satchel'], undefined)
  // A weapon's striking and property runes read as Pathbuilder's label does, without the item name.
  const build = copy(ANYA)
  build.weapons = [weapon({ name: 'Corset Knife', pot: 2, str: 'greaterStriking', runes: ['Flaming', 'Frost'], display: '+2 Striking Corset Knife' })]
  build.armor = [armorRow({ worn: true })]
  build.equipment = []
  const t = await read(build)
  assert.equal(t.importReport.gearKept.find((k) => k.name === 'Corset Knife').runes, '+2 Striking (Greater) Flaming Frost')
})

test('under ABP a kept item does not report the rule\'s potency or striking as dropped runes', async () => {
  const s = await read(real(ABP))
  const knife = s.importReport.gearKept.find((k) => k.name === 'Corset Knife')
  assert.ok(knife)
  assert.equal(knife.runes, undefined)
})

test('a rune the rules lack on an item they have is reported on that item, not kept as gear', async () => {
  const build = copy(ANYA)
  build.weapons = [weapon({ pot: 1, runes: ['Flaming', 'Frost', 'Gleaming'] })]
  build.armor = [armorRow({ worn: true })]
  build.equipment = []
  const s = await read(build)
  // The longsword is the rules': it arrives, with the runes they have.
  const sword = one(s, 'Longsword')
  assert.equal(sword.runes.potency, 1)
  assert.deepEqual(sword.runes.property.map((r) => r.name), ['Flaming', 'Frost'])
  // The rune they lack is no item on the character, and the report says what it was a rune on.
  assert.deepEqual(s.importReport.runesLost, [{ name: 'Gleaming', item: 'Longsword' }])
  assert.equal(keptNames(s).includes('Gleaming'), false)
})

test('property runes keep the export order, and those past the slots are dormant', async () => {
  const build = copy(ANYA)
  const runes = ['Flaming', 'Frost', 'Shock']
  // Pathbuilder's label names only the runes that work (#802).
  build.weapons = [weapon({ pot: 2, str: 'striking', runes, display: '+2 Striking Flaming Frost Longsword' })]
  build.armor = [armorRow({ worn: true })]
  build.equipment = []
  const s = await read(build)
  const sword = one(s, 'Longsword')
  const etched = s.view.runesOn(sword.uid)
  assert.deepEqual([etched.potency, etched.striking, etched.slots], [2, 1, 2])
  assert.deepEqual(etched.property.map((r) => [r.name, r.status]), [['Flaming', 'active'], ['Frost', 'active'], ['Shock', 'dormant']])
  // The label is the one Pathbuilder makes, so nothing became a nickname.
  assert.equal(sword.nickname, null)
})

test("a weapon's label that isn't Pathbuilder's is its nickname", async () => {
  const build = copy(ANYA)
  build.weapons = [weapon({ pot: 1, display: 'Probe Blade' }), weapon({ name: 'Dagger', prof: 'simple', die: 'd4', pot: 1, display: '+1 Dagger (2h)' })]
  build.armor = [armorRow({ prof: 'unarmored', name: "Explorer's Clothing", display: "Explorer's Clothing", worn: true })]
  build.equipment = []
  const s = await read(build)
  assert.equal(one(s, 'Probe Blade').nickname, 'Probe Blade')
  // The two-handed note is table state, not part of the name.
  assert.equal(one(s, 'Dagger').nickname, null)
})

test("multiples of what doesn't stack are one row each, and what stacks keeps a quantity", async () => {
  const build = copy(ANYA)
  build.weapons = []
  build.armor = []
  build.equipment = [['Rope', 2, 'Invested'], ['Torch', 5, 'Invested'], ['Backpack', 1, 'Invested']]
  build.equipmentContainers = {}
  const s = await read(build)
  assert.equal(named(s, 'Rope').length, 2)
  assert.deepEqual(named(s, 'Rope').map((g) => g.qty), [1, 1])
  assert.deepEqual(named(s, 'Torch').map((g) => g.qty), [5])
  // "Invested" is on every row Pathbuilder writes; only an item that can be invested is.
  assert.equal(named(s, 'Rope').every((g) => !g.invested), true)
})

test('"Invested" is read on an item that can be invested, and on no other', async () => {
  const build = copy(ANYA)
  build.weapons = []
  build.armor = []
  build.equipment = [['Doubling Rings', 1, 'Invested'], ['Rope', 1, 'Invested'], ['Chalk', 1]]
  build.equipmentContainers = {}
  const s = await read(build)
  assert.deepEqual(named(s, 'Doubling Rings').map((g) => [g.invested, g.investable]), [[true, true]])
  assert.deepEqual(named(s, 'Rope').map((g) => g.invested), [false])
})

test('a container the rules do not have still holds what was in it', async () => {
  const build = copy(ANYA)
  build.weapons = []
  build.armor = []
  build.equipmentContainers = { '00000000-0000-4000-8000-0000000000aa': { containerName: 'Old Faithful', bagOfHolding: true } }
  build.equipment = [['Rope', 1, '00000000-0000-4000-8000-0000000000aa'], ['Bedroll', 2]]
  const s = await read(build)
  const bag = one(s, 'Old Faithful')
  assert.equal(bag.container.extradimensional, true)
  assert.deepEqual(named(s, 'Rope').map((g) => g.in), [bag.uid])
  assert.ok(keptNames(s).includes('Old Faithful'))
  // Its contents do not count toward Bulk (an extradimensional container); the two bedrolls outside still do.
  assert.equal(s.view.bulk.of[bag.uid], 0)
  assert.equal(s.view.bulk.total, 0.2)
})

test('an empty container the export names is left out', async () => {
  const build = copy(ANYA)
  build.weapons = []
  build.armor = []
  build.equipmentContainers = { '00000000-0000-4000-8000-0000000000bb': { containerName: 'Nothing In Here' } }
  build.equipment = [['Rope', 1]]
  const s = await read(build)
  assert.deepEqual(named(s, 'Nothing In Here'), [])
  assert.deepEqual(keptNames(s), [])
})

test('Proficiency without Level is recognised from the armor totals, and listed as guessed', async () => {
  const build = copy(ABP)
  // The rules' +2 for a trained proficiency, with no level added: the totals Pathbuilder precomputes without it.
  build.acTotal = { ...build.acTotal, acProfBonus: 2 }
  const s = await read(build)
  assert.equal(s.view.character.variants.proficiencyWithoutLevel, true)
  assert.deepEqual(s.importReport.guessedVariants, ['proficiencyWithoutLevel'])
  // The level is left out of the proficiency, with untrained at the rules' −2 (GM Core, "Proficiency without Level").
  const reflex = s.view.sheet.stats['save:reflex']
  assert.ok(reflex.lines.some((l) => l.struck && /without level/.test(l.note || '')), JSON.stringify(reflex.lines))
})

test('the same totals with the level added are Pathbuilder’s default rules', async () => {
  const s = await read(real(ABP))
  assert.equal(s.view.character.variants.proficiencyWithoutLevel, undefined)
  assert.deepEqual(s.importReport.guessedVariants, [])
})

test('the ABP export writes its own values back, and an item the rules lack keeps its name', async () => {
  const original = real(ABP)
  const s = await read(structuredClone(original))
  const written = s.pathbuilder().file.build
  // Nothing about the potency or resilient is stored, so what is written is the rule's.
  assert.deepEqual(written.armor.map((a) => [a.name, a.prof, a.pot, a.res, a.worn]), [
    ['Leather Armor', 'light', 1, 'resilient', true],
    ['Steel Shield', 'shield', 0, '', true],
  ])
  assert.deepEqual(written.armor[1].runes, ['Reinforcing (Lesser)'])
  assert.deepEqual(written.money, original.money)
  // A "Corset Knife" the rules don't have has no Strike to write, so it is kept as a gear row under its name.
  assert.deepEqual(written.weapons, [])
  assert.deepEqual(written.equipment[0], ['Corset Knife', 1])
})
