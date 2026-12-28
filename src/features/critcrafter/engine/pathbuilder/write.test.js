// The Pathbuilder export (#802), against committed real exports: docs/critcrafter/fixtures/pathbuilder-exports, and the gear
// captures of research/pathbuilder-probe-captures, whose rows are quoted here with Pathbuilder's faults put right.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { readExport as readAnyExport } from './all-exports.js'
import { open, choose, give, HUMAN_FIGHTER } from '../testing.js'

const { deriveStats } = createRequire(import.meta.url)('../../../../../functions/critcrafter/derived/index.js')
const real = (name) => JSON.parse(readFileSync(new URL(`../../../../../docs/critcrafter/fixtures/pathbuilder-exports/${name}.json`, import.meta.url)))

const apply = (session, ...actions) => { for (const a of actions) session.apply(a); return session }
const etch = (uid, slot, value, more) => ({ type: 'etchRune', uid, slot, value, free: true, ...more })
const prop = (uid, rune, more) => etch(uid, 'property', `equipment:${rune}`, more)
const built = (session) => session.pathbuilder().file.build
const names = (losses, kind) => losses.filter((l) => l.kind === kind).map((l) => `${l.name}: ${l.note}`)
async function fighter(level = 1) {
  const s = choose(await open(), HUMAN_FIGHTER)
  return apply(s, { type: 'setLevel', level }, { type: 'setDetails', name: 'Probe' })
}

test('the file is plain { success, build } with only the fields Pathbuilder writes', async () => {
  const { file } = (await fighter()).pathbuilder()
  const pathbuilder = real('anya')
  assert.deepEqual(Object.keys(file), ['success', 'build'])
  assert.deepEqual(Object.keys(file.build).sort(), Object.keys(pathbuilder.build).sort())
  for (const part of ['abilities', 'attributes', 'proficiencies', 'acTotal', 'money', 'specificProficiencies']) {
    assert.deepEqual(Object.keys(file.build[part]).sort(), Object.keys(pathbuilder.build[part]).sort(), part)
  }
})

test('a real Dwarf Fighter is written as Pathbuilder wrote it', async () => {
  const original = real('dwarf-fighter-barbarian-resiliency').build
  const b = built(await open({ pathbuilder: { build: original } }))
  for (const key of ['name', 'class', 'level', 'ancestry', 'heritage', 'background', 'keyability', 'size', 'sizeName', 'abilities', 'attributes', 'proficiencies', 'mods', 'lores', 'resistances', 'acTotal']) {
    if (key === 'proficiencies' || key === 'abilities') assert.deepEqual({ ...b[key] }, original[key], key)
    else assert.deepEqual(b[key], original[key], key)
  }
  const rows = (feats) => feats.map((f) => JSON.stringify(f)).sort()
  assert.deepEqual(rows(b.feats), rows(original.feats))
  for (const special of ['Reactive Strike', 'Darkvision', 'Rage', 'Bravery', 'Shield', 'Rock Dwarf']) assert.ok(b.specials.includes(special), special)
})

test('gear rows match a real export: its weapons, clothing and backpack, with "Invested" only where something is invested', async () => {
  const original = real('anya').build
  // Read from the export (#799), the gear is written back as Pathbuilder wrote it. Its numbers are those of level 1.
  const s = await open({ pathbuilder: { build: structuredClone(original) } })
  apply(s, { type: 'setLevel', level: 1 })
  const b = built(s)

  assert.deepEqual(b.weapons, original.weapons)
  assert.deepEqual(b.armor, original.armor)
  assert.deepEqual(b.money, original.money)
  assert.deepEqual(b.acTotal, original.acTotal)
  const [[bucket, held]] = Object.entries(original.equipmentContainers)
  const [[mine, container]] = Object.entries(b.equipmentContainers)
  assert.deepEqual(container, held)
  // Pathbuilder marks every row "Invested"; none of these can be.
  assert.deepEqual(b.equipment, original.equipment.map((row) => row.filter((x) => x !== 'Invested').map((x) => (x === bucket ? mine : x))))
})

// research/pathbuilder-probe-captures, probe-gear-fighter-20.json: its Longsword, Battle Axe, three armors and shield.
const probeGear = async (level) => {
  const s = await fighter(level)
  give(s, { sword: 'equipment:longsword', axe: 'equipment:battle-axe', breast: 'equipment:breastplate', plate: 'equipment:full-plate', shield: 'equipment:steel-shield', rings: 'equipment:doubling-rings', staff: 'equipment:staff-of-fire', pack: 'equipment:backpack' })
  return apply(s,
    etch('sword', 'potency', 1), etch('sword', 'striking', 1), prop('sword', 'flaming'), prop('sword', 'frost'),
    etch('axe', 'potency', 2), etch('axe', 'striking', 2), prop('axe', 'shock'),
    etch('breast', 'potency', 2), etch('breast', 'resilient', 2), prop('breast', 'energy-resistant', { selections: { damageType: 'electricity' } }),
    etch('plate', 'potency', 1), etch('plate', 'resilient', 1), prop('plate', 'energy-resistant', { selections: { damageType: 'fire' } }),
    etch('shield', 'reinforcing', 3),
    { type: 'setNickname', uid: 'sword', nickname: 'Probe Blade' },
    { type: 'equip', uid: 'breast', on: true }, { type: 'invest', uid: 'breast', on: true })
}
const row = (rows, name, more = {}) => rows.find((r) => r.name === name && Object.entries(more).every(([k, v]) => r[k] === v))

test('runes, nicknames and labels are written as Pathbuilder writes them, and the armor faults are fixed', async () => {
  const b = built(await probeGear(20))
  const sword = row(b.weapons, 'Longsword')
  assert.deepEqual([sword.display, sword.pot, sword.str, sword.runes, sword.extraDamage, sword.die, sword.damageType, sword.prof],
    ['Probe Blade', 1, 'striking', ['Flaming', 'Frost'], ['1d6 Fire'], 'd8', 'S', 'martial'])
  const axe = row(b.weapons, 'Battle Axe')
  assert.deepEqual([axe.display, axe.pot, axe.str, axe.runes, axe.extraDamage], ['+2 Striking (Greater) Shock Battle Axe', 2, 'greaterStriking', ['Shock'], ['1d6 Electricity']])
  // Pathbuilder names every body armor after the worn one; each row has its own name here.
  assert.deepEqual(b.armor.map((a) => [a.name, a.prof, a.pot, a.res, a.worn, a.display]), [
    ['Breastplate', 'medium', 2, 'greaterResilient', true, '+2 Armor Resilient (Greater) Energy Resistant - Electricity Breastplate'],
    ['Full Plate', 'heavy', 1, 'resilient', false, '+1 Armor Resilient Energy Resistant - Fire Full Plate'],
    // What is in hand is table state, which no export holds.
    ['Steel Shield', 'shield', 0, '', false, ''],
  ])
  assert.deepEqual(b.armor.map((a) => a.runes), [['Energy Resistant - Electricity'], ['Energy Resistant - Fire'], ['Reinforcing (Moderate)']])
  // Only the worn armor resists (Pathbuilder adds the stowed plate's fire resistance too), and the Fighter's plate armor
  // specialization is a real resistance: 1 + the potency rune (Player Core, "Armor Specialization").
  assert.deepEqual(b.resistances, ['slashing 3', 'electricity 5'])
  assert.deepEqual(b.mods.Fortitude, { 'Item Bonus': 2 })
  assert.equal(b.acTotal.acItemBonus, 6)
  assert.equal(b.acTotal.shieldBonus, null)
})

test('property runes past the item\'s slots are written after the active ones, and left out of the label and extra damage', async () => {
  const s = await probeGear(20)
  apply(s, etch('sword', 'potency', 2), { type: 'setNickname', uid: 'sword', nickname: '' }, etch('sword', 'potency', 1))
  const sword = row(built(s).weapons, 'Longsword')
  assert.deepEqual(sword.runes, ['Flaming', 'Frost'])
  assert.deepEqual(sword.extraDamage, ['1d6 Fire'])
  assert.equal(sword.display, '+1 Striking Flaming Longsword')
})

test('under Automatic Bonus Progression every weapon and body armor row carries its values; a shield keeps its own', async () => {
  const s = await probeGear(10)
  apply(s, { type: 'setVariant', key: 'abp', on: true })
  const b = built(s)
  // abp-gear captures, level 10: weapons pot 2 striking, armor pot 1 resilient, whatever their own runes.
  assert.deepEqual(b.weapons.filter((w) => w.prof !== 'unarmed').map((w) => [w.name, w.pot, w.str]).filter(([n]) => n !== 'Staff of Fire'), [['Longsword', 2, 'striking'], ['Battle Axe', 2, 'striking']])
  assert.deepEqual(b.armor.map((a) => [a.pot, a.res]), [[1, 'resilient'], [1, 'resilient'], [0, '']])
  assert.equal(b.mods.Perception['Potency Bonus'], 1)
  assert.equal(b.mods.Will['Potency Bonus'], 1)
  assert.deepEqual(b.mods['Kineticist Impulse Attack'], { 'Potency Bonus': 2 })
  assert.equal(b.mods.Fortitude['Item Bonus'], undefined)

  apply(s, { type: 'setVariant', key: 'abp', on: false })
  assert.ok(!JSON.stringify(built(s).mods).includes('Potency'))
})

test('an ABP character below level 7 reads back with the rule on, its clothing potency the rule\'s and not a rune', async () => {
  const s = await fighter(6)
  give(s, { clothes: 'equipment:explorers-clothing' })
  apply(s, { type: 'setVariant', key: 'abp', on: true }, { type: 'equip', uid: 'clothes', on: true })
  const b = built(s)
  // Below level 7 the saves and Perception have no potency bonus: the attack line is the only one in mods.
  assert.deepEqual(b.mods, { 'Kineticist Impulse Attack': { 'Potency Bonus': 1 } })
  assert.equal(b.armor[0].pot, 1)
  const again = await open({ pathbuilder: { build: b } })
  assert.equal(again.view.character.variants.abp, true)
  const clothes = again.view.gear.find((g) => g.name === "Explorer's Clothing")
  assert.equal(clothes.runes, null)
  assert.deepEqual(again.view.runesOn(clothes.uid).counts, { potency: 1, striking: 0, resilient: 0, reinforcing: 0 })
})

test('custom modifiers: by name, a weapon\'s attack only on the weapon, negative amounts as they are', async () => {
  const s = await probeGear(5)
  const before = built(s)
  const set = (stat, amount, note) => ({ type: 'setModifier', stat, amount, note })
  apply(s, set('skill:stealth', -2, 'curse'), set('save:will', 1), set('ac', 1), set('strike:sword', 1), set('strike-damage:sword', -1), set('speed', 5), set('hp', 3), set('initiative', 1))
  const { file: { build: b }, losses } = s.pathbuilder()
  assert.equal(b.mods.Stealth['Untyped Bonus'], -2)
  assert.equal(b.mods.Will['Untyped Bonus'], 1)
  for (const key of ['Light Armor', 'Medium Armor', 'Heavy Armor', 'Unarmored']) assert.deepEqual(b.mods[key], { 'Untyped Bonus': 1 })
  assert.equal(b.acTotal.acTotal, before.acTotal.acTotal)
  assert.ok(!Object.keys(b.mods).some((k) => /Weapons|Unarmed Attacks/.test(k)))
  const [sword, was] = [row(b.weapons, 'Longsword'), row(before.weapons, 'Longsword')]
  assert.deepEqual([sword.attack - was.attack, sword.damageBonus - was.damageBonus], [1, -1])
  assert.equal(row(b.weapons, 'Battle Axe').attack, row(before.weapons, 'Battle Axe').attack)
  assert.equal(b.attributes.speedBonus - before.attributes.speedBonus, 5)
  assert.equal(b.attributes.bonushp - before.attributes.bonushp, 3)
  assert.ok(names(losses, 'out').some((l) => l.startsWith('Initiative +1')))
  assert.ok(names(losses, 'alt').some((l) => /Stealth -2: Without its note/.test(l)))
})

test('containers: the nickname names the bucket, a container inside another is two, and what is not carried has a bucket', async () => {
  const s = await fighter()
  give(s, { pack: 'equipment:backpack', pouch: 'equipment:spacious-pouch-type-i', rope: 'equipment:rope', dagger: 'equipment:dagger', ring: 'equipment:doubling-rings' })
  apply(s, { type: 'moveItem', uid: 'pouch', to: 'pack' }, { type: 'moveItem', uid: 'dagger', to: 'pack' }, { type: 'moveItem', uid: 'rope', to: 'not-carried' },
    { type: 'setNickname', uid: 'pack', nickname: 'Old Faithful' }, { type: 'setNickname', uid: 'rope', nickname: 'Climbing Line' }, { type: 'invest', uid: 'ring', on: true })
  const { file: { build: b }, losses } = s.pathbuilder()
  const bucket = (name) => Object.entries(b.equipmentContainers).find(([, c]) => c.containerName === name)
  assert.deepEqual(bucket('Old Faithful')[1], { containerName: 'Old Faithful', bagOfHolding: false, backpack: true, augmentations: false })
  assert.equal(bucket('Spacious Pouch (Type I)')[1].bagOfHolding, true)
  const item = (name) => b.equipment.find((e) => e[0] === name)
  assert.deepEqual(item('Spacious Pouch (Type I)'), ['Spacious Pouch (Type I)', 1, bucket('Old Faithful')[0]])
  assert.deepEqual(item('Rope'), ['Rope', 1, bucket('Not carried')[0]])
  assert.deepEqual(item('Doubling Rings'), ['Doubling Rings', 1, 'Invested'])
  assert.deepEqual(names(losses, 'out'), ['“Climbing Line”: Nickname of Rope'])
  assert.deepEqual(names(losses, 'alt'), ['Spacious Pouch (Type I) in Old Faithful: As two separate containers', 'Dagger: Listed without its place in Old Faithful'])
})

test('handwraps stay an item, and their runes are on the unarmed rows', async () => {
  const s = await fighter(10)
  give(s, { wraps: 'equipment:handwraps-of-mighty-blows' })
  apply(s, etch('wraps', 'potency', 2), etch('wraps', 'striking', 2), prop('wraps', 'ghost-touch'), { type: 'invest', uid: 'wraps', on: true })
  const b = built(s)
  assert.deepEqual(b.equipment, [['Handwraps of Mighty Blows', 1, 'Invested']])
  assert.deepEqual(b.weapons.map((w) => [w.name, w.prof, w.pot, w.str, w.runes, w.display]),
    [['Fist', 'unarmed', 2, 'greaterStriking', ['Ghost Touch'], '+2 Striking (Greater) Ghost Touch Fist']])
})

test('nothing is lost on a plain character; house rules, dormant picks, eidolons are listed as left out', async () => {
  assert.deepEqual((await fighter()).pathbuilder().losses, [])
  const s = await fighter(2)
  apply(s, { type: 'setVariant', key: 'noBulkTracking', on: true }, { type: 'setVariant', key: 'weightlessCoins', on: true }, { type: 'setVariant', key: 'freeArchetype', on: true })
  choose(s, { 'archetype-2': 'Wizard Dedication' })
  apply(s, { type: 'setVariant', key: 'freeArchetype', on: false })
  assert.deepEqual(names(s.pathbuilder().losses, 'out'), ['No bulk tracking: House rule', 'Weightless coins: House rule', 'Wizard Dedication: Dormant pick'])
  const anya = await open({ pathbuilder: real('anya') })
  assert.ok(names(anya.pathbuilder().losses, 'out').includes('Eidolon: Pet'))
})

test('a daily feat is written under the feature that gives its slot, and reads back into it', async () => {
  const s = await fighter(9)
  const offered = s.view.choice('daily:combat-flexibility').options.find((o) => o.name === 'Sudden Charge')
  choose(s, { 'daily:combat-flexibility': offered.id })
  const b = built(s)
  assert.deepEqual(b.feats.find((f) => f[0] === 'Sudden Charge'), ['Sudden Charge', null, 'Fighter Feat', 9, 'Combat Flexibility', 'standardChoice', null])
  const again = await open({ pathbuilder: { build: b } })
  assert.equal(again.view.slot('daily:combat-flexibility').value.id, offered.id)
})

test('table state is not in the file', async () => {
  const s = await probeGear(5)
  const before = s.pathbuilder().file
  apply(s, { type: 'hp', mode: 'damage', amount: 5 }, { type: 'conditions', who: 'self', list: [{ id: 'frightened', value: 1 }] })
  assert.deepEqual(s.pathbuilder().file, before)
})

test('the sheet function reads the numbers the engine shows', async () => {
  const s = await probeGear(10)
  const d = deriveStats(built(s))
  const { stats } = s.view.sheet
  assert.equal(d.hp.value, stats.hp.value)
  assert.equal(d.perception.value, stats.perception.value)
  for (const save of d.saves) assert.equal(save.bonus.value, stats[`save:${save.id}`].value, save.id)
  assert.equal(d.weapons.find((w) => w.name === 'Longsword').attack.value, stats['strike:sword'].value)
})

test('a background’s chosen skill comes back in its Pathbuilder label, and the character’s details too', async () => {
  const original = readAnyExport('pathmuncher/exports/142926-wizard20.json').build
  const s = await open({ pathbuilder: { build: structuredClone(original) } })
  const b = built(s)
  assert.equal(b.background, original.background)
  assert.equal(b.gender, original.gender)
  assert.equal(b.age, original.age)
})
