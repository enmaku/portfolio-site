import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import {
  orderPets,
  petPicker,
  petTopper,
  petSegments,
  petStatsView,
  petAttacksView,
  petAbilitiesView,
  speedText,
  familiarLiveAc,
} from './petsModel.js'
import { tableSheet } from '../table/tableFixture.js'
import { initialState, toggleArmor, toggleShield, setShieldRaised } from '../table/tableState.js'
import { loadPetSample, PET_KINDS } from '../test/petSamples.js'

const pet = (kind) => loadPetSample(kind).pets[0]
const stat = (value, label = 'Base') => ({ value, breakdown: [{ label, amount: value, type: 'base' }] })

test('picker is hidden for exactly one pet and a dropdown for several', () => {
  assert.equal(petPicker([pet('animalCompanion')]).show, false)
  const p = petPicker([pet('eidolon'), pet('animalCompanion'), pet('familiar')])
  assert.equal(p.show, true)
  assert.deepEqual(
    p.options.map((o) => o.label),
    ['Eidolon · Dragon', 'Rex · Young Wolf', 'Pip · Pet'],
  )
  assert.deepEqual(
    p.options.map((o) => o.value),
    ['pets:eidolon#1', 'pets:rex#1', 'pets:familiar#1'],
  )
})

test('a pet with no subtitle is listed by its title alone', () => {
  assert.equal(petPicker([pet('swarm'), pet('horde')]).options[0].label, 'Swarm')
})

test('pets are ordered eidolon, construct, companion, follower, swarm, horde, familiar, stably', () => {
  const shuffled = ['familiar', 'horde', 'swarm', 'follower', 'animalCompanion', 'construct', 'eidolon'].map(pet)
  assert.deepEqual(
    orderPets(shuffled).map((p) => p.kind),
    ['eidolon', 'construct', 'animalCompanion', 'follower', 'swarm', 'horde', 'familiar'],
  )
  const a = { ...pet('animalCompanion'), key: 'a' }
  const b = { ...pet('animalCompanion'), key: 'b' }
  assert.deepEqual(orderPets([b, a]).map((p) => p.key), ['b', 'a'])
})

test('companion topper: title, kind caption, tracked HP max, AC, Perception and Speed', () => {
  const t = petTopper(pet('animalCompanion'), { liveAc: null })
  assert.equal(t.title, 'Rex')
  assert.equal(t.caption, 'Animal companion · Young Wolf')
  assert.equal(t.hp.mode, 'pet')
  assert.equal(t.hp.target.stat.value, 28)
  assert.equal(t.ac.stat.value, 18)
  assert.equal(t.perception.stat.value, 7)
  assert.equal(t.speed, '40 ft')
})

test('speed text abbreviates a long movement list with a plus', () => {
  assert.equal(speedText([]), '—')
  assert.equal(speedText([{ type: 'land', feet: 30 }]), '30 ft')
  assert.equal(speedText([{ type: 'land', feet: 30 }, { type: 'fly', feet: 30 }]), '30 ft+')
})

test('eidolon HP slot is the character shared HP, AC is the first preset', () => {
  const t = petTopper(pet('eidolon'), { liveAc: null })
  assert.equal(t.hp.mode, 'shared')
  assert.equal(t.hp.caption, 'shared')
  assert.equal(t.ac.stat.value, pet('eidolon').presets[0].ac.value)
  assert.equal(t.caption, 'Eidolon · Dragon')
})

test('a pet with no numbers shows dashes and nothing tappable', () => {
  const t = petTopper(pet('swarm'), { liveAc: null })
  assert.equal(t.hp.mode, 'none')
  assert.equal(t.hp.text, '—')
  assert.equal(t.ac, null)
  assert.equal(t.perception, null)
  assert.equal(t.speed, '—')
  assert.equal(t.caption, 'Swarm')
})

test('a barding-unmatched companion (ac null) shows no AC', () => {
  assert.equal(petTopper({ ...pet('animalCompanion'), ac: null }, { liveAc: null }).ac, null)
})

test('familiar AC is the live armor AC and follows armor changes', () => {
  const live = { value: 17, breakdown: [{ label: 'Chain shirt', amount: 17, type: 'item' }] }
  const t = petTopper(pet('familiar'), { liveAc: live })
  assert.equal(t.ac.stat, live)
  assert.equal(t.ac.label, 'AC')
  assert.equal(petTopper(pet('familiar'), { liveAc: stat(12) }).ac.stat.value, 12)
})

test('a Spellslime-style familiar with its own AC keeps it', () => {
  const p = { ...pet('familiar'), acFromMaster: false, ac: stat(15) }
  assert.equal(petTopper(p, { liveAc: stat(20) }).ac.stat.value, 15)
})

test('segments: numbered cards show all three; no-number cards show Abilities only', () => {
  const ids = (k) => petSegments(pet(k)).map((s) => s.id)
  for (const k of ['animalCompanion', 'familiar', 'eidolon', 'construct']) assert.deepEqual(ids(k), ['stats', 'attacks', 'abilities'])
  for (const k of ['follower', 'swarm', 'horde']) assert.deepEqual(ids(k), ['abilities'])
})

test('a pet with nothing in Abilities hides that segment', () => {
  assert.deepEqual(
    petSegments({ ...pet('animalCompanion'), abilities: [], equipment: [] }).map((s) => s.id),
    ['stats', 'attacks'],
  )
})

test('companion stats: three saves, six ability mods, caption, skills with ladder, credit', () => {
  const v = petStatsView(pet('animalCompanion'))
  assert.deepEqual(v.saves.map((s) => [s.label, s.stat.value]), [['Fortitude', 7], ['Reflex', 8], ['Will', 6]])
  assert.equal(v.abilities.length, 6)
  assert.deepEqual(v.abilities[0], { id: 'str', label: 'STR', mod: '+2' })
  assert.equal(v.abilities[3].mod, '−4')
  assert.equal(v.caption, 'Small · low-light vision, scent (imprecise) 30 feet')
  assert.equal(v.skills.length, 16)
  assert.equal(v.skills[0].ladder.filter((r) => r.current).length, 1)
  assert.match(v.credit, /Pathfinder Player Core/)
  assert.match(v.credit, /ORC/)
})

test('familiar stats: no ability cards, skill rows bonus only, no credit', () => {
  const v = petStatsView(pet('familiar'))
  assert.deepEqual(v.abilities, [])
  assert.equal(v.skills.length, 3)
  assert.equal(v.skills[0].ladder, null)
  assert.equal(v.credit, null)
  assert.match(v.note, /Skilled/)
})

test('eidolon stats: note, null reflex skipped, both presets side by side with attack lines', () => {
  const v = petStatsView(pet('eidolon'))
  assert.equal(v.note, 'base, before attribute boosts')
  assert.deepEqual(v.saves.map((s) => s.label), ['Fortitude', 'Will'])
  assert.deepEqual(v.presets.map((p) => p.label), ['Brazen', 'Slinking'])
  assert.deepEqual(v.presets[0].attacks.map((a) => a.label), ['Strikes'])
  assert.deepEqual(v.presets[1].attacks.map((a) => a.label), ['Finesse Strikes', 'Other Strikes'])
  assert.equal(v.presets[0].mods[0].label, 'STR')
  assert.equal(v.presets[0].ac.stat.value, pet('eidolon').presets[0].ac.value)
  assert.equal(v.presets[0].reflex.stat.value, pet('eidolon').presets[0].reflex.value)
})

test('construct stats carry the situational-modification note', () => {
  assert.match(petStatsView(pet('construct')).note, /Situational/)
})

test('attacks: companion rows, familiar "No attacks", eidolon placeholder', () => {
  const v = petAttacksView(pet('animalCompanion'))
  assert.equal(v.rows.length, 1)
  assert.ok(v.rows[0].damage)
  assert.equal(v.rows[0].bonus.stat.value, pet('animalCompanion').attacks[0].bonus.value)
  assert.equal(petAttacksView(pet('familiar')).empty, 'No attacks')
  assert.equal(petAttacksView(pet('eidolon')).empty, 'Strike bonuses are shown per preset on the Stats segment')
})

test('petSegments tolerates a missing pet (empty pets list)', () => {
  assert.deepEqual(petSegments(undefined), [])
})

test('abilities: source tags as labels, untagged has none, equipment as plain text', () => {
  assert.deepEqual(petAbilitiesView(pet('familiar')).cards.map((c) => c.tagLabel), ['Familiar', 'Familiar', null])
  assert.equal(petAbilitiesView(pet('animalCompanion')).cards[0].tagLabel, 'Companion')
  assert.equal(petAbilitiesView(pet('eidolon')).cards[0].tagLabel, 'Evolution')
  assert.deepEqual(petAbilitiesView(pet('animalCompanion')).equipment, ['Light barding'])
  assert.equal(petAbilitiesView({ ...pet('animalCompanion'), equipment: [{ name: 'Statuette', qty: 2 }] }).equipment[0], 'Statuette ×2')
})

test('every pet sample and fixture sheet with pets builds full views without throwing', () => {
  const sheets = PET_KINDS.map(loadPetSample)
  const dir = new URL('../fixtures/', import.meta.url)
  for (const f of readdirSync(dir)) if (f.endsWith('.sheet.json')) sheets.push(JSON.parse(readFileSync(new URL(f, dir), 'utf8')))
  let n = 0
  for (const s of sheets) {
    for (const p of orderPets(s.pets ?? [])) {
      n++
      petTopper(p, { liveAc: s.header.unarmoredAc })
      petStatsView(p)
      petAttacksView(p)
      petAbilitiesView(p)
      assert.ok(petSegments(p).length >= 1)
    }
  }
  assert.ok(n >= 7)
})

test('familiarLiveAc follows worn armor and ignores a raised shield', () => {
  const sheet = tableSheet()
  let s = initialState(sheet)
  assert.equal(familiarLiveAc(sheet, s).value, 15)
  s = toggleArmor(sheet, s, 'plate').state
  assert.equal(familiarLiveAc(sheet, s).value, 21)
  s = toggleShield(sheet, s, 'tower').state
  s = setShieldRaised(sheet, s, true).state
  const ac = familiarLiveAc(sheet, s)
  assert.equal(ac.value, 21)
  assert.equal(ac.breakdown.reduce((n, b) => n + b.amount, 0), 21)
})

test('tracked pet topper shows current HP, temp HP and max from table state', () => {
  const t = petTopper(pet('animalCompanion'), { liveAc: null, track: { hp: 11, max: 28, tempHp: 4, repair: false } })
  assert.equal(t.hp.mode, 'pet')
  assert.equal(t.hp.current, 11)
  assert.equal(t.hp.max, 28)
  assert.equal(t.hp.temp, 4)
  assert.equal(t.hp.healLabel, 'Heal')
  assert.equal(t.hp.target.stat.value, 28)
})

test('a repair-only pet labels Heal as Repair', () => {
  const t = petTopper(pet('construct'), { liveAc: null, track: { hp: 5, max: 23, tempHp: 0, repair: true } })
  assert.equal(t.hp.healLabel, 'Repair')
})

test('a pet with HP but no tracking entry falls back to the sheet max', () => {
  const t = petTopper(pet('animalCompanion'), { liveAc: null })
  assert.equal(t.hp.current, 28)
  assert.equal(t.hp.temp, 0)
})

import { petChoiceRows, petHasAnswers, toggleDraft } from './petsModel.js'

const QUESTIONS = [
  { id: 'preset', label: 'Preset', type: 'pickOne', options: [{ value: 'Brazen', label: 'Brazen' }], answer: 'Brazen' },
  { id: 'boosts-5', label: 'Level 5 boosts', type: 'pickN', pick: 4, options: [{ value: 'str', label: 'Strength' }, { value: 'dex', label: 'Dexterity' }], answer: ['str', 'dex'] },
  { id: 'boosts-10', label: 'Level 10 boosts', type: 'pickN', pick: 4, options: [], answer: null },
]

test('choice rows: label, the chosen option labels, a check only for an answered pick-N', () => {
  const rows = petChoiceRows({ questions: QUESTIONS })
  assert.deepEqual(rows, [
    { id: 'preset', label: 'Preset', answered: true, text: 'Brazen', check: false },
    { id: 'boosts-5', label: 'Level 5 boosts', answered: true, text: 'Strength, Dexterity', check: true },
    { id: 'boosts-10', label: 'Level 10 boosts', answered: false, text: null, check: false },
  ])
})

test('a pet without questions has no rows and no answers', () => {
  assert.deepEqual(petChoiceRows(pet('animalCompanion')), [])
  assert.equal(petHasAnswers(pet('animalCompanion')), false)
  assert.equal(petHasAnswers({ questions: QUESTIONS }), true)
  assert.equal(petHasAnswers({ questions: [QUESTIONS[2]] }), false)
})

test('pick-N draft toggles and never exceeds the count', () => {
  let d = []
  for (const v of ['a', 'b', 'c', 'd', 'e']) d = toggleDraft(d, v, 4)
  assert.deepEqual(d, ['a', 'b', 'c', 'd'])
  assert.deepEqual(toggleDraft(d, 'b', 4), ['a', 'c', 'd'])
})
