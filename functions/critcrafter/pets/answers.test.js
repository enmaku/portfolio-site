'use strict'
// Pet answers (spec #653) through the sheet assembly: export + petAnswers in, pets[] with questions[],
// corrected numbers and warnings[] out. Eidolon goldens: pet-goldens.md 3.3 (capture #526: level 5, Brazen,
// Str/Dex/Con/Wis boosts shows AC 22, Fort +11, Ref +10, Will +10, Perception +10).
const test = require('node:test')
const assert = require('node:assert/strict')
const { loadBuild, syntheticBuild } = require('../test/builds')
const { sheetFor, petWarnings } = require('./testUtil')

const at = (name, level) => ({ ...loadBuild(name), level })
const eidolonOf = (sheet) => sheet.pets.find((p) => p.kind === 'eidolon')
const familiarOf = (sheet) => sheet.pets.find((p) => p.kind === 'familiar')
const q = (pet, id) => (pet.questions || []).find((x) => x.id === id)
const answers = (rec) => ({ 'pets:eidolon#1': { id: 'eidolon:dragon eidolon', eidolon: rec } })
const brazen = (rec = {}) => ({ preset: 'Brazen', ...rec })
const codes = (sheet) => sheet.warnings.filter((w) => /^pet_answer/.test(w.code)).map((w) => w.code)

test('no answers: an eidolon asks the preset and the next unanswered boost level, nothing else', async () => {
  const pet = eidolonOf(await sheetFor(at('summoner-eidolon-level5', 11)))
  assert.equal(pet.answerId, 'eidolon:dragon eidolon')
  assert.deepEqual(pet.questions.map((x) => x.id), ['preset', 'boosts-5'])
  assert.deepEqual(pet.questions.map((x) => x.answer), [null, null])
  assert.equal(q(pet, 'boosts-5').type, 'pickN')
  assert.equal(q(pet, 'boosts-5').pick, 4)
  assert.equal(q(pet, 'boosts-5').path, 'eidolon.boosts.5')
  assert.deepEqual(q(pet, 'preset').options.map((o) => o.value), ['Brazen', 'Slinking'])
  assert.match(pet.note, /base, before attribute boosts/)
})

test('a level 1 eidolon asks only the preset', async () => {
  const pet = eidolonOf(await sheetFor(loadBuild('summoner-eidolon-format-test')))
  assert.deepEqual(pet.questions.map((x) => x.id), ['preset'])
})

test('level 5 boosts Str/Dex/Con/Wis with Brazen: AC 22, Fort +11, Ref +10, Will +10, Perception +10 (capture #526)', async () => {
  const sheet = await sheetFor(at('summoner-eidolon-level5', 5), [], {
    petAnswers: answers(brazen({ boosts: { 5: ['str', 'dex', 'con', 'wis'] } })),
  })
  const pet = eidolonOf(sheet)
  assert.equal(pet.presets.length, 1)
  assert.equal(pet.presets[0].ac.value, 22)
  assert.equal(pet.presets[0].reflex.value, 10)
  assert.equal(pet.saves.fortitude.value, 11)
  assert.equal(pet.saves.will.value, 10)
  assert.equal(pet.perception.value, 10)
  assert.match(pet.note, /include the attribute boosts you chose/)
  assert.deepEqual(pet.questions.map((x) => x.id), ['preset', 'boosts-5'])
  assert.deepEqual(q(pet, 'boosts-5').answer, ['str', 'dex', 'con', 'wis'])
  assert.deepEqual(codes(sheet), [])
})

test('boosts above +4 count half: Str +4 needs two boosts for +5 (level 11, golden Strikes 19 + 1)', async () => {
  const rec = brazen({ boosts: { 5: ['str', 'dex', 'con', 'wis'], 10: ['str', 'dex', 'con', 'int'] } })
  const sheet = await sheetFor(at('summoner-eidolon-level5', 11), [], { petAnswers: answers(rec) })
  const pet = eidolonOf(sheet)
  assert.equal(pet.presets[0].attacks[0].bonus.value, 19 + 1)
  assert.deepEqual(pet.abilityMods.map((m) => [m.id, m.mod]).filter(([id]) => ['con', 'int', 'wis'].includes(id)), [['con', 3], ['int', 2], ['wis', 1]])
  assert.deepEqual(pet.questions.map((x) => x.id), ['preset', 'boosts-5', 'boosts-10', 'boosts-15'].slice(0, 3))
  assert.equal(q(pet, 'boosts-10').answer.length, 4)
})

test('the first boost above +4 gives nothing visible; the second adds one', async () => {
  const one = eidolonOf(await sheetFor(at('summoner-eidolon-level5', 5), [], { petAnswers: answers(brazen({ boosts: { 5: ['str', 'dex', 'con', 'wis'] } })) }))
  assert.equal(one.presets[0].attacks[0].bonus.value, 4 + 4 + 5) // Str stays +4
})

test('a boost level is only valid after the earlier one: level 10 without level 5 is ignored with a warning', async () => {
  const sheet = await sheetFor(at('summoner-eidolon-level5', 11), [], { petAnswers: answers(brazen({ boosts: { 10: ['str', 'dex', 'con', 'wis'] } })) })
  assert.deepEqual(codes(sheet), ['pet_answer_invalid'])
  assert.deepEqual(eidolonOf(sheet).questions.map((x) => x.id), ['preset', 'boosts-5'])
  assert.doesNotMatch(JSON.stringify(sheet.warnings), /str/)
})

test('a milestone above the character level and a wrong count are invalid', async () => {
  const sheet = await sheetFor(at('summoner-eidolon-level5', 5), [], { petAnswers: answers(brazen({ boosts: { 5: ['str', 'dex', 'con'], 10: ['str', 'dex', 'con', 'wis'] } })) })
  assert.deepEqual(codes(sheet), ['pet_answer_invalid', 'pet_answer_invalid'])
  assert.equal(q(eidolonOf(sheet), 'boosts-5').answer, null)
})

test('level 17 summoners also get the transcendence question: +1 to one attribute, no half rule', async () => {
  const build = at('summoner-eidolon-level5', 17)
  const plain = eidolonOf(await sheetFor(build))
  assert.deepEqual(plain.questions.map((x) => x.id), ['preset', 'boosts-5', 'transcend'])
  const rec = brazen({ transcend: 'str' })
  const pet = eidolonOf(await sheetFor(build, [], { petAnswers: answers(rec) }))
  assert.equal(pet.presets[0].attacks[0].bonus.value, plain.presets.find((p) => p.label === 'Brazen').attacks[0].bonus.value + 1)
  assert.equal(q(pet, 'transcend').answer, 'str')
})

test('transcendence below level 17 is invalid', async () => {
  const sheet = await sheetFor(at('summoner-eidolon-level5', 11), [], { petAnswers: answers({ transcend: 'str' }) })
  assert.deepEqual(codes(sheet), ['pet_answer_invalid'])
})

test('a preset that is not one of the eidolon type presets is invalid and unanswered', async () => {
  const sheet = await sheetFor(at('summoner-eidolon-level5', 5), [], { petAnswers: answers({ preset: 'Nonsense' }) })
  assert.deepEqual(codes(sheet), ['pet_answer_invalid'])
  assert.equal(eidolonOf(sheet).presets.length, 2)
})

test('answers whose fingerprint belongs to another pet are ignored with pet_answers_stale', async () => {
  const stale = { 'pets:eidolon#1': { id: 'eidolon:angel eidolon', eidolon: brazen() } }
  const sheet = await sheetFor(at('summoner-eidolon-level5', 5), [], { petAnswers: stale })
  assert.deepEqual(codes(sheet), ['pet_answers_stale'])
  assert.equal(eidolonOf(sheet).presets.length, 2)
  assert.deepEqual(eidolonOf(sheet).questions.map((x) => x.answer), [null, null])
})

test('petAnswers that is not an object, or names no pet, changes nothing', async () => {
  const base = JSON.stringify(eidolonOf(await sheetFor(at('summoner-eidolon-level5', 5))))
  assert.equal(JSON.stringify(eidolonOf(await sheetFor(at('summoner-eidolon-level5', 5), [], { petAnswers: [1] }))), base)
  assert.equal(JSON.stringify(eidolonOf(await sheetFor(at('summoner-eidolon-level5', 5), [], { petAnswers: { 'pets:other#1': { id: 'x' } } }))), base)
})

for (const [type, preset] of [['Elemental', 'Primordial Elemental'], ['Swarm', 'Slinking Swarm']]) {
  test(`${type} eidolon: numbers appear once the preset is answered`, async () => {
    const build = syntheticBuild({ class: 'Summoner', specials: [`${type} Eidolon`, 'Manifest Eidolon'] })
    const bare = eidolonOf(await sheetFor(build))
    assert.equal(bare.perception, null)
    assert.deepEqual(bare.questions.map((x) => x.id), ['preset'])
    const petAnswers = { 'pets:eidolon#1': { id: `eidolon:${type.toLowerCase()} eidolon`, eidolon: { preset } } }
    const sheet = await sheetFor(build, [], { petAnswers })
    const pet = eidolonOf(sheet)
    assert.notEqual(pet.perception, null)
    assert.equal(pet.presets.length, 1)
    assert.equal(pet.presets[0].label, preset)
    assert.notEqual(pet.saves.fortitude, null)
    assert.deepEqual(petWarnings(sheet).map((w) => w.code), [])
  })
}

// ---- familiars -----------------------------------------------------------------------------

const FAMILIAR = { type: 'Familiar', name: 'Fam', abilities: [], equipment: [] }
const witch = (abilities) =>
  syntheticBuild({
    class: 'Witch',
    level: 5,
    abilities: { int: 18 },
    proficiencies: { unarmored: 2, fortitude: 2, reflex: 2, will: 4 },
    spellCasters: [{ name: 'Witch', ability: 'int', proficiency: 2, innate: false, spellcastingType: 'prepared', spells: [], prepared: [] }],
    familiars: [{ ...FAMILIAR, abilities }],
  })
const famAnswers = (rec) => ({ 'pets:fam#1': { id: 'familiar:', familiar: rec } })
const skill = (pet, name) => pet.skills.find((s) => s.name === name).bonus.value

test('Skilled: the skill is asked, and the answered skill gets the casting attribute like Acrobatics', async () => {
  const build = witch(['Skilled'])
  const bare = familiarOf(await sheetFor(build))
  assert.deepEqual(bare.questions.map((x) => x.id), ['skilledSkill'])
  assert.equal(bare.answerId, 'familiar:')
  assert.equal(q(bare, 'skilledSkill').options.length, 16)
  assert.equal(skill(bare, 'Arcana'), 5)
  const pet = familiarOf(await sheetFor(build, [], { petAnswers: famAnswers({ skilledSkill: 'Arcana' }) }))
  assert.equal(skill(pet, 'Arcana'), skill(pet, 'Acrobatics'))
  assert.equal(q(pet, 'skilledSkill').answer, 'Arcana')
})

test('Skilled answered leaves only the other unanswered choices in the card note', async () => {
  const build = witch(['Skilled', 'Resistance'])
  const bare = familiarOf(await sheetFor(build))
  assert.match(bare.note, /^Choices for Skilled and Resistance aren't in the export/)
  const pet = familiarOf(await sheetFor(build, [], { petAnswers: famAnswers({ skilledSkill: 'Arcana' }) }))
  assert.equal(pet.note, "Choices for Resistance aren't in the export")
})

test('a familiar with no Skilled, or an unknown skill, ignores the stored skill with a warning', async () => {
  const none = await sheetFor(witch(['Tough']), [], { petAnswers: famAnswers({ skilledSkill: 'Arcana' }) })
  assert.deepEqual(codes(none), ['pet_answer_invalid'])
  assert.equal(familiarOf(none).questions, undefined)
  const bad = await sheetFor(witch(['Skilled']), [], { petAnswers: famAnswers({ skilledSkill: 'Basketweaving' }) })
  assert.deepEqual(codes(bad), ['pet_answer_invalid'])
})

test('Fast Movement is asked only with more than one Speed, and the chosen Speed becomes 40', async () => {
  const two = witch(['Fast Movement', 'Flier'])
  const bare = familiarOf(await sheetFor(two))
  assert.deepEqual(bare.questions.map((x) => x.id), ['fastSpeed'])
  assert.deepEqual(q(bare, 'fastSpeed').options.map((o) => o.value), ['land', 'fly'])
  const pet = familiarOf(await sheetFor(two, [], { petAnswers: famAnswers({ fastSpeed: 'fly' }) }))
  assert.deepEqual(pet.speeds, [{ type: 'land', feet: 25 }, { type: 'fly', feet: 40 }])
  const one = familiarOf(await sheetFor(witch(['Fast Movement'])))
  assert.equal(one.questions, undefined)
})

test('a Fast Movement answer naming a Speed the familiar lacks is invalid', async () => {
  const sheet = await sheetFor(witch(['Fast Movement', 'Flier']), [], { petAnswers: famAnswers({ fastSpeed: 'swim' }) })
  assert.deepEqual(codes(sheet), ['pet_answer_invalid'])
})

test('renaming a familiar keeps nothing by itself: answers are looked up by pet key, fingerprint ignores the nickname', async () => {
  const build = witch(['Skilled'])
  build.familiars[0].name = 'Other'
  const pet = familiarOf(await sheetFor(build, [], { petAnswers: { 'pets:other#1': { id: 'familiar:', familiar: { skilledSkill: 'Arcana' } } } }))
  assert.equal(q(pet, 'skilledSkill').answer, 'Arcana')
})

test('pets that need data rather than answers never carry questions', async () => {
  const sheet = await sheetFor(loadBuild('captain-followers'))
  assert.ok(sheet.pets.every((p) => p.questions === undefined && p.answerId === undefined))
})

test('answered cases stay valid against the schema (sheetFor validates every sheet)', async () => {
  await sheetFor(at('summoner-eidolon-level5', 11), [], { petAnswers: answers(brazen({ boosts: { 5: ['str', 'dex', 'con', 'wis'] } })) })
})
