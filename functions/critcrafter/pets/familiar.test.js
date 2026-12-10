'use strict'
// Seam: a Pathbuilder export goes through the sheet assembly; the returned pets[] is checked against
// literals quoted from docs/critcrafter/fixtures/pet-goldens.md (section named in each test).
const test = require('node:test')
const assert = require('node:assert/strict')
const { loadBuild, syntheticBuild } = require('../test/builds')
const { entry } = require('../test/memoryStore')
const { sheetFor, petWarnings } = require('./testUtil')

const values = (pet, names) => names.map((n) => pet.skills.find((s) => s.name === n).bonus.value)
const saves = (pet) => [pet.saves.fortitude.value, pet.saves.reflex.value, pet.saves.will.value]
const familiarOf = (sheet) => sheet.pets.find((p) => p.kind === 'familiar')
const feat = (name, type = 'General Feat', level = 1) => [name, null, type, level]

// pet-goldens.md 2.1 many-pets-oracle: Spider Mask familiar (capture #510)
test('Oracle Spider Mask familiar: title, key, HP, saves, Perception, skills, Speed (2.1)', async () => {
  const sheet = await sheetFor(loadBuild('many-pets-oracle'))
  const fam = familiarOf(sheet)
  assert.equal(fam.title, 'Familiar (Spider Mask (Adaze))')
  assert.equal(fam.subtitle, 'Familiar')
  assert.equal(fam.key, 'pets:familiar-spider-mask-adaze#1')
  assert.equal(fam.hp.value, 35)
  assert.equal(fam.ac, null)
  assert.equal(fam.acFromMaster, true)
  assert.deepEqual(saves(fam), [10, 12, 16])
  assert.equal(fam.perception.value, 11)
  assert.deepEqual(values(fam, ['Acrobatics', 'Stealth', 'Athletics']), [11, 11, 7])
  assert.deepEqual(fam.speeds, [{ type: 'land', feet: 25 }])
  assert.equal(fam.size, 'Tiny')
  assert.deepEqual(fam.senses, ['low-light vision', 'darkvision'])
  assert.deepEqual(petWarnings(sheet), [])
})

test('Oracle familiar ability tags: Darkvision and Manual Dexterity Familiar, Share Senses and Tattoo Transformation Master (2.1, capture #510)', async () => {
  const fam = familiarOf(await sheetFor(loadBuild('many-pets-oracle')))
  assert.deepEqual(
    fam.abilities.map((a) => [a.name, a.tag]),
    [['Darkvision', 'familiar'], ['Share Senses', 'master'], ['Tattoo Transformation', 'master'], ['Manual Dexterity', 'familiar']],
  )
})

test('the Oracle sheet orders companions before the familiar and keeps pet row keys unique across pets (section 6)', async () => {
  const sheet = await sheetFor(loadBuild('many-pets-oracle'))
  assert.equal(sheet.pets[sheet.pets.length - 1].kind, 'familiar')
  const keys = sheet.pets.flatMap((p) => [p.key, ...p.skills.map((s) => s.key), ...p.abilities.map((a) => a.key)])
  assert.equal(new Set(keys).size, keys.length)
  assert.ok(keys.every((k) => k.startsWith('pets:') || k.startsWith('petSkills:') || k.startsWith('petAbilities:')))
})

// 2.2 witch-familiar-perception (capture #526)
test('Witch familiar with Tough and Flier (2.2)', async () => {
  const sheet = await sheetFor(loadBuild('witch-familiar-perception'))
  const fam = familiarOf(sheet)
  assert.equal(fam.title, 'Familiar')
  assert.equal(fam.key, 'pets:familiar#1')
  assert.equal(fam.hp.value, 14)
  assert.deepEqual(saves(fam), [6, 6, 6])
  assert.equal(fam.perception.value, 6)
  assert.deepEqual(values(fam, ['Acrobatics', 'Stealth', 'Arcana']), [6, 6, 2])
  assert.deepEqual(fam.speeds, [{ type: 'land', feet: 25 }, { type: 'fly', feet: 25 }])
  assert.deepEqual(petWarnings(sheet), [])
})

test('the patron "Familiar of ..." special moves from the Class group to the familiar and the Familiar group (2.2)', async () => {
  const sheet = await sheetFor(loadBuild('witch-familiar-perception'))
  const fam = familiarOf(sheet)
  const patron = fam.abilities.find((a) => a.name === 'Familiar of Flowing Script')
  assert.equal(patron.tag, 'familiar')
  const inGroup = (section, id) => (sheet[section].groups.find((g) => g.id === id) || { entries: [] }).entries.map((e) => e.name)
  assert.ok(!inGroup('features', 'class').includes('Familiar of Flowing Script'))
  assert.ok(!inGroup('actions', 'class').includes('Familiar of Flowing Script'))
  assert.ok([...inGroup('features', 'familiar'), ...inGroup('actions', 'familiar')].includes('Familiar of Flowing Script'))
})

// 2.3 taraan-skyseeker (rules)
test('Taraan Elemental Wisp familiar: title, subtitle, HP, saves, burrow Speed; the shield is not in the AC (2.3)', async () => {
  const sheet = await sheetFor(loadBuild('taraan-skyseeker'))
  const fam = familiarOf(sheet)
  assert.equal(fam.title, 'Elemental Wisp (Earth) (Erudite (Eru))')
  assert.equal(fam.subtitle, 'Elemental Wisp (Earth)')
  assert.equal(fam.key, 'pets:elemental-wisp-earth-erudite-eru#1')
  assert.equal(fam.hp.value, 14)
  assert.deepEqual(saves(fam), [6, 6, 9])
  assert.equal(fam.perception.value, 6)
  assert.deepEqual(values(fam, ['Acrobatics', 'Stealth', 'Arcana']), [6, 6, 2])
  assert.deepEqual(fam.speeds, [{ type: 'land', feet: 25 }, { type: 'burrow', feet: 5 }])
  assert.equal(fam.acFromMaster, true)
  assert.deepEqual(petWarnings(sheet), [])
})

// 2.4 pet-feat-familiar (rules)
test('Pet-feat pet: subtitle Pet, 3 + level Perception, Tough and Climber (2.4)', async () => {
  const sheet = await sheetFor(loadBuild('pet-feat-familiar'))
  assert.equal(sheet.pets.length, 1)
  const fam = sheet.pets[0]
  assert.equal(fam.kind, 'familiar')
  assert.equal(fam.title, 'Familiar')
  assert.equal(fam.subtitle, 'Pet')
  assert.equal(fam.key, 'pets:familiar#1')
  assert.equal(fam.hp.value, 21)
  assert.deepEqual(saves(fam), [8, 8, 7])
  assert.equal(fam.perception.value, 6)
  assert.deepEqual(values(fam, ['Acrobatics', 'Stealth', 'Arcana']), [6, 6, 3])
  assert.deepEqual(fam.speeds, [{ type: 'land', feet: 25 }, { type: 'climb', feet: 25 }])
  assert.equal(fam.note, null)
})

// 2.5 witch-familiar-skilled-resistance (rules)
test('Skilled / Resistance familiar: Familiar minimum Perception and the choices note (2.5)', async () => {
  const sheet = await sheetFor(loadBuild('witch-familiar-skilled-resistance'))
  const fam = familiarOf(sheet)
  assert.equal(fam.hp.value, 5)
  assert.deepEqual(saves(fam), [4, 4, 5])
  assert.equal(fam.perception.value, 4)
  assert.ok(fam.perception.breakdown.some((b) => b.label === 'Familiar minimum' && b.amount === 3))
  assert.deepEqual(values(fam, ['Acrobatics', 'Stealth', 'Arcana']), [4, 4, 1])
  assert.deepEqual(fam.speeds, [{ type: 'land', feet: 25 }])
  assert.equal(fam.note, "Choices for Skilled and Resistance aren't in the export")
  assert.deepEqual(fam.abilities.map((a) => a.name), ['Skilled', 'Resistance', 'Greater Resistance'])
})

// 2.6 synthetic familiar cases (#534)
const FAMILIAR = { type: 'Familiar', name: 'Fam', specific: null, equipment: [], abilities: ['Tough'] }
const master5 = (over = {}) =>
  syntheticBuild({
    level: 5,
    class: 'Wizard',
    abilities: { dex: 14, con: 12, wis: 12 },
    proficiencies: { unarmored: 2, fortitude: 2, reflex: 2, will: 4 },
    familiars: [FAMILIAR],
    ...over,
  })
const caster = (name, ability) => ({ name, ability, proficiency: 2, innate: false, spellcastingType: 'prepared', spells: [], prepared: [] })
const perception = async (build) => familiarOf(await sheetFor(build)).perception.value

test('synthetic master: HP 35 with Tough, AC from the master, saves 8/9/10, other skills +5 (2.6)', async () => {
  const fam = familiarOf(await sheetFor(master5({ abilities: { dex: 14, con: 12, wis: 12, int: 16 }, spellCasters: [caster('Wizard', 'int')] })))
  assert.equal(fam.hp.value, 35)
  assert.deepEqual(saves(fam), [8, 9, 10])
  assert.deepEqual(values(fam, ['Arcana', 'Athletics']), [5, 5])
})

test('Alchemist: Alchemical Familiar replaces the pool with Intelligence, +8 not Pathbuilder +9 (2.6)', async () => {
  const build = master5({ class: 'Alchemist', abilities: { int: 16, cha: 18 }, feats: [feat('Alchemical Familiar', 'Class Feat')] })
  const fam = familiarOf(await sheetFor(build))
  assert.equal(fam.perception.value, 8)
  assert.deepEqual(values(fam, ['Acrobatics', 'Stealth']), [8, 8])
  assert.ok(fam.perception.breakdown.some((b) => b.label === 'Intelligence (Alchemical Familiar)'))
})

test('Kineticist: Elemental Familiar gives Constitution, +9 (2.6)', async () => {
  const build = master5({ class: 'Kineticist', abilities: { con: 18, cha: 12 }, feats: [feat('Elemental Familiar', 'Class Feat')] })
  assert.equal(await perception(build), 9)
})

test('Wizard with Elementalist Dedication keeps the casting pool: Elemental Familiar is not the Kineticist override, +9 (2.6)', async () => {
  const build = master5({ abilities: { int: 18, con: 12 }, spellCasters: [caster('Wizard', 'int')], feats: [feat('Elemental Familiar', 'Archetype Feat'), feat('Elementalist Dedication', 'Archetype Feat')] })
  assert.equal(await perception(build), 9)
})

test('Champion with Familiar Master Dedication and only a focus block: focus Charisma counts, +9 (2.6)', async () => {
  const build = master5({
    class: 'Champion',
    abilities: { cha: 18 },
    focus: { divine: { cha: { abilityBonus: 4, proficiency: 2, itemBonus: 0, focusCantrips: [], focusSpells: [] } } },
    feats: [feat('Familiar Master Dedication', 'Archetype Feat')],
  })
  assert.equal(await perception(build), 9)
})

test('Wizard with the Pet feat only: always 3 + level, +8, not Pathbuilder +9 (2.6)', async () => {
  const build = master5({ abilities: { int: 18 }, spellCasters: [caster('Wizard', 'int')], feats: [feat('Pet')] })
  const fam = familiarOf(await sheetFor(build))
  assert.equal(fam.perception.value, 8)
  assert.equal(fam.subtitle, 'Pet')
})

test('Witch with a real familiar and the Pet feat: one familiar card with the merge note, +9 (2.6)', async () => {
  const build = master5({ class: 'Witch', abilities: { int: 18 }, specials: ['Familiar'], spellCasters: [caster('Witch', 'int')], feats: [feat('Pet')] })
  const sheet = await sheetFor(build)
  assert.equal(sheet.pets.length, 1)
  assert.equal(sheet.pets[0].perception.value, 9)
  assert.equal(sheet.pets[0].subtitle, 'Familiar')
  assert.equal(sheet.pets[0].note, "Pathbuilder merges the Pet feat's pet into this familiar; only one is exported")
  assert.deepEqual(petWarnings(sheet), [])
})

test('Other Spells and innate casters are not in the familiar attribute pool', async () => {
  const build = master5({
    abilities: { cha: 20, int: 16 },
    spellCasters: [caster('Other Spells (Staves etc)', 'cha'), { ...caster('Innate Spells', 'cha'), innate: true }, caster('Wizard', 'int')],
  })
  assert.equal(await perception(build), 8)
})

test('the familiar saves keep the master item bonus and drop circumstance and status (2.1)', async () => {
  const build = master5({ mods: { Fortitude: { 'Item Bonus': 1, 'Status Bonus': 2, 'Circumstance Bonus': 1 } } })
  const fam = familiarOf(await sheetFor(build))
  assert.equal(fam.saves.fortitude.value, 9)
  assert.deepEqual(fam.saves.fortitude.breakdown.map((b) => b.type).filter((t) => t === 'status' || t === 'circumstance'), [])
})

test('Spellslime: its own AC 10 + level, not from the master (2.6)', async () => {
  const fam = familiarOf(await sheetFor(master5({ familiars: [{ ...FAMILIAR, specific: 'Spellslime' }] })))
  assert.equal(fam.ac.value, 15)
  assert.equal(fam.acFromMaster, false)
})

test('specific familiars: Spirit Guide HP 35, Aeon Wyrd no land Speed, Talking Head land 15, Corgi Mount Small, Gennayn Diplomacy +9 (2.6)', async () => {
  const witch = (specific, abilities = []) => master5({ class: 'Witch', abilities: { int: 18 }, spellCasters: [caster('Witch', 'int')], familiars: [{ ...FAMILIAR, specific, abilities }] })
  assert.equal(familiarOf(await sheetFor(witch('Spirit Guide'))).hp.value, 35)
  assert.deepEqual(familiarOf(await sheetFor(witch('Aeon Wyrd'))).speeds, [])
  assert.deepEqual(familiarOf(await sheetFor(witch('Talking Head'))).speeds, [{ type: 'land', feet: 15 }])
  assert.equal(familiarOf(await sheetFor(witch('Corgi Mount'))).size, 'Small')
  assert.equal(values(familiarOf(await sheetFor(witch('Gennayn'))), ['Diplomacy'])[0], 9)
  assert.equal(familiarOf(await sheetFor(witch(null))).size, 'Tiny')
})

test('a familiar with the Construct ability is repair-only; others are not', async () => {
  assert.equal(familiarOf(await sheetFor(master5({ familiars: [{ ...FAMILIAR, abilities: ['Construct'] }] }))).repairOnly, true)
  assert.equal(familiarOf(await sheetFor(master5())).repairOnly, false)
})

test('an empty familiar name falls back to the kind without a warning', async () => {
  const sheet = await sheetFor(master5({ familiars: [{ ...FAMILIAR, name: '' }] }))
  assert.equal(familiarOf(sheet).title, 'Familiar')
  assert.deepEqual(sheet.warnings.filter((w) => /name/.test(w.code)).map((w) => w.code), [])
})

test('a familiar without an ability list keeps familiar_unparsed and makes no card', async () => {
  const sheet = await sheetFor(master5({ familiars: [{ name: 'Broken' }, null] }))
  assert.equal(sheet.pets.length, 0)
  assert.deepEqual(sheet.warnings.filter((w) => w.code === 'familiar_unparsed').length, 2)
})

// familiarAbility as the first lookup hint
test('familiar abilities resolve from the familiar-ability entry first, on the Pets card and in the Actions Familiar group', async () => {
  const wrong = entry('action', 'Speech', { description: '<p>The wrong Speech.</p>', actionType: 'action', actions: 1 })
  const right = entry('familiarAbility', 'Speech', { description: '<p>The familiar Speech.</p>' })
  const build = master5({ familiars: [{ ...FAMILIAR, abilities: ['Speech'] }] })
  const sheet = await sheetFor(build, [wrong, right])
  assert.equal(familiarOf(sheet).abilities[0].rules.html, '<p>The familiar Speech.</p>')
  const group = sheet.actions.groups.find((g) => g.id === 'familiar')
  assert.equal(group.entries[0].rules.html, '<p>The familiar Speech.</p>')
})

test('a familiar ability missing from the corpus warns once (Actions path) and the Pets copy adds none', async () => {
  const sheet = await sheetFor(master5({ familiars: [{ ...FAMILIAR, abilities: ['Totally Unknown Trick'] }] }), [], { omit: ['Totally Unknown Trick'] })
  const misses = sheet.warnings.filter((w) => w.code === 'name_unmatched' && /Totally Unknown Trick/.test(w.detail))
  assert.deepEqual(misses.map((w) => w.path), ['actions.familiar'])
  const ability = familiarOf(sheet).abilities[0]
  assert.equal(ability.tag, null)
  assert.equal(ability.rules, null)
})
