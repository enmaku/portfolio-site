// The gear, runes, coins and variant rules an export carries (#799). Two committed exports hold them: an oracle with runed
// weapons, armor and containers (many-pets-oracle), and a necromancer under automatic bonus progression (jack-necromancer9).
// The export's own faults are built by hand from one of them.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { open } from '../testing.js'
import { writePathbuilder } from './write.js'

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

test('a qualifier in the rules\' name is part of it: the export\'s "Clothing (Desert)" keeps its own name', async () => {
  const s = await read(real(ABP))
  // The rules list cold-weather, fine, high-fashion fine and ordinary clothing; desert clothing is not any of them, so the
  // export's item is kept as it is named rather than swapped for another kind of clothing (#911).
  assert.deepEqual(named(s, 'Clothing (Cold-Weather)'), [])
  const desert = one(s, 'Clothing (Desert)')
  assert.deepEqual([desert.entry, desert.unsupported], [null, { kind: 'item' }])
  assert.ok(keptNames(s).includes('Clothing (Desert)'))
  // Clothing the export does name with a rules qualifier is still that item.
  const build = copy(ANYA)
  build.weapons = []
  build.armor = []
  build.equipment = [['Clothing (Cold-Weather)', 1, 'Invested']]
  build.equipmentContainers = {}
  assert.equal(one(await read(build), 'Clothing (Cold-Weather)').entry.id, 'equipment:clothing-cold-weather')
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

test('a container the export marks a backpack arrives worn, so it ignores its first 2 Bulk (#914)', async () => {
  const s = await read(real(ABP))
  const pack = one(s, 'Backpack')
  // Pathbuilder's container says it is worn on the back (`backpack`), which is what lets it ignore Bulk (Player Core, "Bulk").
  assert.deepEqual([pack.worn, pack.container.ignored], [true, 2])
  assert.deepEqual(s.view.bulk.containers[pack.uid].ignored, 2)
  // A worn backpack weighs nothing itself, and its contents are inside the 2 Bulk it ignores: it adds none of the carried load.
  assert.equal(s.view.bulk.of[pack.uid], 0)
  assert.equal(s.view.bulk.total, 8.6)
  // Wearing is saved with the character, as a worn item's wearing is.
  assert.equal(s.view.character.inventory.items.find((it) => it.uid === pack.uid).worn, true)
})

test('a container the export does not mark a backpack arrives carried, and ignores nothing (#914)', async () => {
  const build = copy(ABP)
  build.equipmentContainers = Object.fromEntries(Object.entries(build.equipmentContainers).map(([id, c]) => [id, { ...c, backpack: false }]))
  const s = await read(build)
  const pack = one(s, 'Backpack')
  assert.deepEqual([pack.worn, s.view.bulk.containers[pack.uid].ignored], [false, 0])
  // Carried, it weighs what is stowed on it and hides nothing (Player Core, "Bulk").
  assert.equal(s.view.bulk.of[pack.uid], 1.4)
})

test('Proficiency without Level is recognised from the armor totals, and listed as guessed', async () => {
  const build = copy(ABP)
  // The rules' +2 for a trained proficiency, with no level added: the totals Pathbuilder precomputes without it.
  build.acTotal = { ...build.acTotal, acProfBonus: 2 }
  const s = await read(build)
  assert.equal(s.view.character.variants.proficiencyWithoutLevel, true)
  // Both rules are the import's guess: the export is under ABP too (#932).
  assert.deepEqual(s.importReport.guessedVariants, ['abp', 'proficiencyWithoutLevel'])
  // The level is left out of the proficiency, with untrained at the rules' −2 (GM Core, "Proficiency without Level").
  const reflex = s.view.sheet.stats['save:reflex']
  assert.ok(reflex.lines.some((l) => l.struck && /without level/.test(l.note || '')), JSON.stringify(reflex.lines))
})

test('an export without the level means untrained +0, which is all Pathbuilder has (F-settings-09, #992)', async () => {
  const build = copy(ABP)
  build.acTotal = { ...build.acTotal, acProfBonus: 2 }
  const s = await read(build)
  assert.equal(s.view.character.variants.untrainedPenalty, 0)
  const untrained = Object.values(s.view.sheet.stats).flatMap((stat) => stat.lines || []).filter((l) => /^Untrained/.test(l.label))
  assert.ok(untrained.length)
  assert.deepEqual([...new Set(untrained.map((l) => l.value))], [0])
  assert.ok(!s.pathbuilder().losses.some((l) => /Untrained/.test(JSON.stringify(l))))
})

test('the same totals with the level added are Pathbuilder’s default rules', async () => {
  const s = await read(real(ABP))
  assert.equal(s.view.character.variants.proficiencyWithoutLevel, undefined)
  // ABP is on and guessed (#932); the level is in these totals, so Proficiency without Level is not.
  assert.deepEqual(s.importReport.guessedVariants, ['abp'])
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

test('armor and a shield the rules do not have keep the export\'s own reading of how they are worn (#913)', async () => {
  const build = copy(ANYA)
  build.weapons = []
  build.equipment = []
  build.equipmentContainers = {}
  build.armor = [armorRow({ name: 'Kilted Breastplate', display: 'Kilted Breastplate', worn: true }), armorRow({ name: "Caster's Targe", prof: 'shield', display: '', worn: true })]
  const s = await read(build)
  const suit = one(s, 'Kilted Breastplate')
  const shield = one(s, "Caster's Targe")
  // Neither is a rules entry, so each keeps what the export said it is: the screens can offer the right toggle for it.
  assert.deepEqual([suit.unsupported, shield.unsupported], [{ kind: 'item', use: 'armor' }, { kind: 'item', use: 'shield' }])
  // The editor has no AC, Hardness or hand for either, so both are kept as worn: one toggle, worn or carried.
  assert.deepEqual([suit.worn, suit.wearable, shield.worn, shield.held, shield.wearable], [true, true, true, 0, true])
  // Which is saved with the character, as a worn item's wearing is.
  const stored = s.view.character.inventory.items.filter((it) => [suit.uid, shield.uid].includes(it.uid))
  assert.deepEqual(stored.map((it) => [it.item.name, it.worn, it.held]), [['Kilted Breastplate', true, undefined], ["Caster's Targe", true, undefined]])
  // They stay Unsupported, and stay out of the armor and shield numbers, which the rules have nothing for.
  assert.deepEqual(keptNames(s).sort(), ["Caster's Targe", 'Kilted Breastplate'])
  assert.deepEqual(s.view.gear.filter((g) => g.kind === 'armor' || g.kind === 'shield'), [])
})

test('an armor or shield the rules do have is unchanged by #913', async () => {
  const build = copy(ANYA)
  build.armor = [armorRow({ name: 'Leather Armor', worn: true }), armorRow({ name: 'Steel Shield', prof: 'shield', display: '', worn: true })]
  const s = await read(build)
  assert.deepEqual([one(s, 'Leather Armor').unsupported, one(s, 'Leather Armor').kind, one(s, 'Leather Armor').worn], [undefined, 'armor', true])
  assert.deepEqual([one(s, 'Steel Shield').kind, one(s, 'Steel Shield').held, one(s, 'Steel Shield').worn], ['shield', 1, false])
})

test('"Scroll of <Spell>" is the scroll of the spell\'s rank under its own name, and casts nothing (#1047)', async () => {
  const build = copy(ANYA)
  const before = await read(copy(ANYA))
  build.equipment = [['Scroll of Sure Strike', 1], ['Scroll of Augury', 1], ['Scroll of Fleet Step', 1]]
  const s = await read(build)
  assert.deepEqual(['Sure Strike', 'Augury', 'Fleet Step'].map((spell) => {
    const g = one(s, `Scroll of ${spell}`)
    return [g.id, g.qty, g.unsupported]
  }), [
    ['equipment:scroll-of-1st-rank-spell', 1, undefined],
    ['equipment:scroll-of-2nd-rank-spell', 1, undefined],
    ['equipment:scroll-of-1st-rank-spell', 1, undefined],
  ])
  assert.deepEqual(keptNames(s).filter((n) => n.startsWith('Scroll')), [])
  assert.deepEqual(s.view.itemSources, before.view.itemSources)
})

test('a scroll of no spell that goes on one, or of a spell the rules lack, is kept by name (#1047)', async () => {
  const build = copy(ANYA)
  const names = ['Scroll of Guidance', 'Scroll of Lay on Hands', 'Scroll of Nothing Much']
  build.equipment = names.map((n) => [n, 1])
  const s = await read(build)
  assert.deepEqual(names.filter((n) => !keptNames(s).includes(n)), [])
})

test('a recognized scroll goes back to Pathbuilder under its own name (#1047)', async () => {
  const build = copy(ANYA)
  build.equipment = [['Scroll of Sure Strike', 1], ['Scroll of Fleet Step', 1]]
  const s = await read(build)
  const { file, losses } = writePathbuilder(s.view)
  assert.deepEqual(file.build.equipment.filter((r) => r[0].startsWith('Scroll')), [['Scroll of Sure Strike', 1], ['Scroll of Fleet Step', 1]])
  assert.deepEqual(losses.filter((l) => /Scroll/.test(JSON.stringify(l))), [])
})
