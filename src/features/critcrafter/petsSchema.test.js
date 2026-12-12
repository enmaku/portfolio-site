import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { validateSheet, findSumInvariantViolations } from './test/sheetSchema.js'
import { minimalSheet } from './test/minimalSheet.js'
import { PET_KINDS, PET_SAMPLES_DIR, loadPetSample } from './test/petSamples.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const docsDir = path.join(here, '../../../docs/critcrafter')

const PET_WARNING_CODES = [
  'eidolon_unrecognized',
  'pet_animal_unknown',
  'pet_advancement_unsupported',
  'eidolon_type_unsupported',
  'pet_type_unexpected',
  'pet_unparsed',
  'barding_unknown',
  'construct_mod_unknown',
  'pet_feat_unassigned',
  'pet_answers_stale',
  'pet_answer_invalid',
]

const PET_SCHEMA = JSON.parse(fs.readFileSync(path.join(docsDir, 'sheet.schema.json'), 'utf8')).$defs.pet
const OPTIONAL_PET_FIELDS = ['answerId', 'questions'] // additive (spec #653): present only when there is something to ask
const PET_FIELDS = Object.keys(PET_SCHEMA.properties).filter((f) => !OPTIONAL_PET_FIELDS.includes(f))

test('there is exactly one sample sheet per pet kind', () => {
  const files = fs
    .readdirSync(PET_SAMPLES_DIR)
    .filter((f) => f.endsWith('.sheet.json'))
    .sort()
  assert.deepEqual(files, PET_KINDS.map((k) => `sample-${k}.sheet.json`).sort())
})

for (const kind of PET_KINDS) {
  test(`the ${kind} sample sheet validates, keeps the sum invariant and holds one pet of that kind`, () => {
    const sheet = loadPetSample(kind)
    const r = validateSheet(sheet)
    assert.equal(r.valid, true, JSON.stringify(r.errors))
    assert.deepEqual(findSumInvariantViolations(sheet), [])
    assert.equal(sheet.pets.length, 1)
    assert.equal(sheet.pets[0].kind, kind)
  })
}

test('the sum invariant covers pet Stats: a pet HP that does not add up is reported with its path', () => {
  const sheet = loadPetSample('animalCompanion')
  sheet.pets[0].hp.value += 1
  const v = findSumInvariantViolations(sheet)
  assert.equal(v.length, 1)
  assert.equal(v[0].path, 'pets[0].hp')
})

test('the sum invariant reaches Stats nested in attacks, skills, saves and eidolon presets', () => {
  const companion = loadPetSample('animalCompanion')
  companion.pets[0].attacks[0].bonus.value += 1
  companion.pets[0].skills[0].bonus.value += 1
  companion.pets[0].saves.will.value += 1
  assert.deepEqual(
    findSumInvariantViolations(companion)
      .map((x) => x.path)
      .sort(),
    ['pets[0].attacks[0].bonus', 'pets[0].saves.will', 'pets[0].skills[0].bonus'],
  )
  const eidolon = loadPetSample('eidolon')
  eidolon.pets[0].presets[0].ac.value += 1
  eidolon.pets[0].presets[0].attacks[0].bonus.value += 1
  assert.deepEqual(
    findSumInvariantViolations(eidolon)
      .map((x) => x.path)
      .sort(),
    ['pets[0].presets[0].ac', 'pets[0].presets[0].attacks[0].bonus'],
  )
})

test('pets is optional: a sheet without it validates, and so does an empty list', () => {
  const sheet = minimalSheet()
  assert.equal('pets' in sheet, false)
  assert.equal(validateSheet(sheet).valid, true)
  sheet.pets = []
  assert.equal(validateSheet(sheet).valid, true)
})

test('null and empty fields are accepted: a follower with no numbers, a familiar with master AC', () => {
  const follower = loadPetSample('follower').pets[0]
  assert.equal(follower.hp, null)
  assert.equal(follower.ac, null)
  assert.equal(follower.perception, null)
  assert.deepEqual(follower.saves, { fortitude: null, reflex: null, will: null })
  assert.deepEqual(follower.attacks, [])
  const familiar = loadPetSample('familiar').pets[0]
  assert.equal(familiar.ac, null)
  assert.equal(familiar.acFromMaster, true)
  assert.deepEqual(familiar.abilityMods, [])
})

test('an eidolon carries two presets, shares the character HP and leaves ac and reflex null', () => {
  const eidolon = loadPetSample('eidolon').pets[0]
  assert.equal(eidolon.sharedHp, true)
  assert.equal(eidolon.ac, null)
  assert.equal(eidolon.saves.reflex, null)
  assert.equal(eidolon.presets.length, 2)
  assert.equal(
    eidolon.abilityMods.some((m) => m.id === 'str' || m.id === 'dex'),
    false,
  )
})

test('a construct is repair-only and a table-derived pet carries a licence credit', () => {
  const construct = loadPetSample('construct').pets[0]
  assert.equal(construct.repairOnly, true)
  assert.ok(['ORC', 'OGL'].includes(construct.credit.license))
})

test('a pet missing any required field is rejected', () => {
  assert.ok(PET_FIELDS.length >= 22)
  for (const field of PET_FIELDS) {
    const sheet = loadPetSample('animalCompanion')
    delete sheet.pets[0][field]
    assert.equal(validateSheet(sheet).valid, false, `missing ${field} should be rejected`)
  }
})

test('answerId and questions are the only optional pet fields, and well-formed questions validate', () => {
  assert.deepEqual(Object.keys(PET_SCHEMA.properties).filter((f) => !PET_SCHEMA.required.includes(f)).sort(), ['answerId', 'questions'])
  const sheet = loadPetSample('eidolon')
  sheet.pets[0].answerId = 'eidolon:dragon eidolon'
  sheet.pets[0].questions = [
    { id: 'preset', path: 'eidolon.preset', label: 'Preset', prompt: 'Which?', type: 'pickOne', options: [{ value: 'Brazen', label: 'Brazen', hint: 'Str +4' }], answer: null },
    { id: 'boosts-5', path: 'eidolon.boosts.5', label: 'Level 5 boosts', prompt: 'Which four?', type: 'pickN', pick: 4, options: [{ value: 'str', label: 'Strength' }], answer: ['str'] },
  ]
  assert.equal(validateSheet(sheet).valid, true)
  sheet.pets[0].questions[0].type = 'pickSome'
  assert.equal(validateSheet(sheet).valid, false)
  sheet.pets[0].questions[0].type = 'pickOne'
  delete sheet.pets[0].questions[0].path
  assert.equal(validateSheet(sheet).valid, false)
})

const malformed = {
  'an unknown kind': (p) => (p.kind = 'dragon'),
  'a string hp': (p) => (p.hp = 'ten'),
  'an hp Stat with a string value': (p) => (p.hp = { value: '10', breakdown: [] }),
  'an hp Stat without a breakdown': (p) => (p.hp = { value: 10 }),
  'a numeric title': (p) => (p.title = 7),
  'a non-boolean repairOnly': (p) => (p.repairOnly = 'no'),
  'a non-boolean sharedHp': (p) => (p.sharedHp = null),
  'a non-array attacks': (p) => (p.attacks = null),
  'an attack without damage': (p) => delete p.attacks[0].damage,
  'an unknown ability id': (p) => (p.abilityMods[0].id = 'luck'),
  'a fractional ability mod': (p) => (p.abilityMods[0].mod = 1.5),
  'a fractional speed': (p) => (p.speeds[0].feet = 12.5),
  'a skill with an unknown rank': (p) => (p.skills[0].rank = 'X'),
  'a credit with an unknown licence': (p) => (p.credit = { source: 'Book', license: 'MIT' }),
  'a credit without a source': (p) => (p.credit = { license: 'ORC' }),
  'an ability with an unknown tag': (p) => (p.abilities[0].tag = 'wizard'),
  'a non-string note': (p) => (p.note = 5),
  'an equipment row without qty': (p) => (p.equipment = [{ name: 'Barding' }]),
  'a save that is not a Stat': (p) => (p.saves.fortitude = 4),
  'missing saves.will': (p) => delete p.saves.will,
}

for (const [label, mutate] of Object.entries(malformed)) {
  test(`a pet with ${label} is rejected`, () => {
    const sheet = loadPetSample('animalCompanion')
    mutate(sheet.pets[0])
    assert.equal(validateSheet(sheet).valid, false)
  })
}

test('an eidolon preset missing a field, or with a malformed attack line, is rejected', () => {
  for (const mutate of [
    (preset) => delete preset.reflex,
    (preset) => delete preset.label,
    (preset) => (preset.attacks[0] = { label: 'Strikes' }),
    (preset) => (preset.abilityMods = 'str'),
  ]) {
    const sheet = loadPetSample('eidolon')
    mutate(sheet.pets[0].presets[0])
    assert.equal(validateSheet(sheet).valid, false)
  }
})

test('a pets entry that is not an object, or a pets value that is not an array, is rejected', () => {
  const a = minimalSheet()
  a.pets = ['familiar']
  assert.equal(validateSheet(a).valid, false)
  const b = minimalSheet()
  b.pets = {}
  assert.equal(validateSheet(b).valid, false)
})

test('all eleven pet warning codes are accepted', () => {
  assert.equal(PET_WARNING_CODES.length, 11)
  const sheet = loadPetSample('animalCompanion')
  sheet.warnings = PET_WARNING_CODES.map((code) => ({ code, path: 'pets[0]', detail: 'x' }))
  const r = validateSheet(sheet)
  assert.equal(r.valid, true, JSON.stringify(r.errors))
})

test('the schema names every pet warning code in the warning code description', () => {
  const schema = JSON.parse(fs.readFileSync(path.join(docsDir, 'sheet.schema.json'), 'utf8'))
  const text = schema.$defs.warning.properties.code.description
  for (const code of PET_WARNING_CODES) assert.ok(text.includes(code), code)
})

test('a warning without a path is still rejected', () => {
  const sheet = loadPetSample('animalCompanion')
  sheet.warnings = [{ code: 'pet_unparsed', detail: 'x' }]
  assert.equal(validateSheet(sheet).valid, false)
})

test('the regenerate script never writes into the sample pets directory', () => {
  const script = fs.readFileSync(
    path.join(here, '../../../scripts/critcrafter-regenerate-fixtures.mjs'),
    'utf8',
  )
  assert.equal(/fixtures\/pets|['"]pets['"]/.test(script), false)
})

test('the fixtures README documents the sample pet sheets and that they are never regenerated', () => {
  const readme = fs.readFileSync(path.join(docsDir, 'fixtures/README.md'), 'utf8')
  assert.match(readme, /fixtures\/pets/)
  assert.match(readme, /sample-<kind>\.sheet\.json/)
  assert.match(readme, /never regenerated/i)
})
