// #800: spells, focus and innate spells read out of a Pathbuilder export, each in its own source.
// Where a reading is not confirmed by a real export it says so: those follow the exporter's code as
// research/spellcasting-export-projection (section 5) describes.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { openSession } from '../index.js'
import { writePathbuilder } from './write.js'
import { loadBundleFromDisk } from '../../editor/rules/bundleFromDisk.js'

const bundle = await loadBundleFromDisk()
const load = (name) => JSON.parse(readFileSync(new URL(`../../../../../docs/critcrafter/fixtures/${name}.json`, import.meta.url)))
const read = (json) => openSession({ bundle, pathbuilder: json })
const value = (s, id) => s.view.slot(id)?.value
const names = (list) => (list || []).map((r) => r.name)

test('a spontaneous class caster keeps its repertoire: the picks fill the level steps, the rules\' gifts stay theirs', () => {
  // lithrei-woeborn: Oracle 2. The export lists Vitality Lash (a cantrip) and Soothe, which the mystery grants.
  const s = read(load('pathbuilder-exports/lithrei-woeborn'))
  const oracle = s.view.casting.find((c) => c.key === 'class:oracle')
  assert.equal(oracle.type, 'spontaneous')
  // Of the export's spells, Bullhorn, Message, Command and Sanctuary are in the rules; the rest are outside the boundary.
  assert.deepEqual(names(value(s, 'spells:class:oracle:1')).sort(), ['Bullhorn', 'Command', 'Message', 'Sanctuary'])
  const known = [...oracle.cantrips, ...Object.values(oracle.repertoire).flat()]
  // Vitality Lash and Soothe are the rules' gifts, once each.
  assert.deepEqual(known.filter((r) => r.from === 'granted').map((r) => r.name).sort(), ['Soothe', 'Vitality Lash'])
  assert.equal(known.filter((r) => r.name === 'Soothe').length, 1)
  assert.equal(known.filter((r) => r.name === 'Vitality Lash').length, 1)
})

test('spells outside the boundary are kept by name in their source and listed as Unsupported', () => {
  const s = read(load('pathbuilder-exports/lithrei-woeborn'))
  const oracle = s.view.casting.find((c) => c.key === 'class:oracle')
  const kept = [...oracle.cantrips, ...Object.values(oracle.repertoire).flat()].filter((r) => r.unsupported).map((r) => r.name)
  assert.deepEqual(kept.sort(), ['Defended by Spirits', 'Glamorize', 'Read the Air', 'Spirit Ward', 'Wash Your Luck'])
  assert.deepEqual(s.importReport.spells.kept.filter((k) => k.kind === 'spell' && k.from === 'Oracle').map((k) => k.name).sort(), kept.sort())
  assert.deepEqual(s.importReport.spells.kept.find((k) => k.name === 'Defended by Spirits'), { key: 'class:oracle', name: 'Defended by Spirits', from: 'Oracle', kind: 'spell', level: 1 })
})


test('a cantrip count that genuinely differs is still reported', () => {
  const json = load('pathbuilder-exports/lithrei-woeborn')
  json.build.spellCasters[0].perDay[0] = 4
  const s = read(json)
  const oracle = s.importReport.spells.differs.find((d) => d.key === 'class:oracle')
  assert.deepEqual(oracle.cantrips, { rules: 5, pb: 4 })
  assert.deepEqual(oracle.slots, {})
})

test('a prepared caster without a spellbook keeps what is prepared, and the Cleric Font gives the font', () => {
  // taraan-skyseeker: Cleric 2 with the Witch as a dual class. The file's `spells` are the prepared spells.
  const s = read(load('pathbuilder-exports/taraan-skyseeker'))
  const cleric = s.view.casting.find((c) => c.key === 'class:cleric')
  assert.equal(cleric.type, 'prepared')
  assert.equal(cleric.font, 'Healing font')
  assert.equal(value(s, 'class:divine-font#divineFont'), 'heal')
  assert.deepEqual(names(cleric.prepared[1]), ['Summon Construct', 'Admonishing Ray', 'Helpful Steps'])
  assert.deepEqual(names(cleric.cantrips).sort(), ['Dancing Lights', 'Detect Magic', 'Divine Lance', 'Forbidding Ward', 'Stabilize', 'Torturous Trauma'].sort())
  // The font's slots are the cleric's own: 3 at rank 1, and 4 more from the font.
  assert.deepEqual(cleric.table.curriculum, { 1: 4 })
})

test('a caster the editor has no source for is kept as sent: a dual class\'s second class', () => {
  const s = read(load('pathbuilder-exports/taraan-skyseeker'))
  const witch = s.view.casting.find((c) => c.name === 'Witch')
  assert.equal(witch.unsupported.type, 'prepared')
  const record = s.view.character.spellcasting.sources.find((x) => x.name === 'Witch')
  assert.equal(record.kind, 'custom')
  assert.deepEqual(record.slots, { 1: 3 })
  assert.equal(record.tradition, 'arcane')
  assert.equal(record.ability, 'int')
  assert.deepEqual(record.prepared[1].map((r) => r.name).sort(), ['Pocket Library', 'Shattering Gem', 'True Strike'])
  assert.ok(record.spellbook.some((r) => r.name === 'Charm'))
  assert.deepEqual(s.importReport.spells.kept.find((k) => k.kind === 'caster'), { key: record.key, name: 'Witch', kind: 'caster' })
})

test('an archetype caster with no dedication here is kept as sent, not guessed', () => {
  // cy-an-copperbottom: an Inventor whose Wizard Dedication is an awarded feat the plan has no slot for.
  const s = read(load('pathbuilder-exports/cy-an-copperbottom'))
  const source = s.view.casting.find((c) => c.unsupported)
  assert.equal(source.name, 'Archetype Wizard')
  const record = s.view.character.spellcasting.sources.find((x) => x.key === source.key)
  // Both are in the file's rank 0 prepared group: kept where it put them.
  assert.deepEqual(record.cantrips.map((r) => r.name), ['Prestidigitation', 'Eat Fire'])
  assert.equal(s.importReport.spells.kept[0].name, 'Archetype Wizard')
})

test('a prepared caster keeps its book in the level steps and its prepared spells at the rank prepared', () => {
  // wizard-04: Wizard 20. Its school is chosen from the focus spell the file names (Earthworks).
  const s = read(load('pathmuncher/exports/generated/wizard-04'))
  const wizard = s.view.casting.find((c) => c.key === 'class:wizard')
  assert.ok(wizard.curriculum.length, 'the school the file names gives its curriculum')
  assert.ok(wizard.prepared[2].some((r) => r.name === 'Phantom Crowd'))
  assert.ok(wizard.prepared[1].some((r) => r.name === 'Breathe Fire'))
  // The steps hold what the level plan gives; the rest of the book is added beside them.
  const steps = Object.entries(s.view.character.slots).filter(([id]) => id.startsWith('spells:class:wizard:'))
  assert.ok(steps.length > 10)
  assert.ok(steps.some(([, v]) => v.value.some((r) => r.name === 'Hydraulic Push')))
  // The rest of the book is added to the source itself, out of the level steps.
  const record = s.view.character.spellcasting.sources.find((x) => x.key === 'class:wizard')
  assert.ok(record.spellbook.length > 0)
  assert.deepEqual(s.importReport.spells.differs, [])
  assert.deepEqual(s.importReport.spells.guessed, [{ key: 'class:wizard', title: 'Wizard spells', why: ['Level learned'] }])
})

test('an innate spell the file names fills the choice of the feat that grants it; one outside the rules is kept', () => {
  // wizard-08: Otherworldly Magic grants Shield; Otherworldly Acumen's Floating Harness is outside the boundary.
  const s = read(load('pathmuncher/exports/generated/wizard-08'))
  assert.equal(value(s, 'ancestry-1').selections.cantrip, 'spell:shield')
  assert.ok(s.view.sheet.innate.some((r) => r.name === 'Shield'))
  assert.ok(s.importReport.spells.kept.some((k) => k.kind === 'spell' && k.name === 'Floating Harness' && k.from === 'Otherworldly Acumen'))
})

test('a focus spell the file names is evidence for the choice that grants it; one nothing grants is kept', () => {
  const s = read(load('pathmuncher/exports/generated/wizard-04'))
  assert.ok(s.view.sheet.focus.spells.some((x) => x.name === 'Earthworks'))
  assert.equal(s.importReport.spells.kept.filter((k) => k.from === 'Focus').length, 0)
  // taraan-skyseeker's focus spells are the unsupported Witch's: nothing here grants them.
  const t = read(load('pathbuilder-exports/taraan-skyseeker'))
  assert.deepEqual(t.importReport.spells.kept.filter((k) => k.from === 'Focus').map((k) => k.name).sort(), ['Discern Secrets', 'Elemental Betrayal', 'Phase Familiar'])
})

test('item spells come in as one source of their own, with its kind and tradition guessed', () => {
  // lithrei-woeborn lists Daze (a cantrip) and Cycle of Retribution under Other Spells (Staves etc).
  const s = read(load('pathbuilder-exports/lithrei-woeborn'))
  const [items] = s.view.itemSources.filter((x) => x.kind === 'custom')
  assert.equal(items.name, 'Other Spells')
  assert.equal(items.type, 'charges')
  assert.equal(items.tradition, 'arcane')
  assert.deepEqual(items.spells.map((x) => [x.name, x.rank]), [['Daze', 0], ['Cycle of Retribution', 1]])
  assert.deepEqual(s.importReport.spells.guessed.find((g) => g.title === 'Other Spells'), { key: items.key, title: 'Other Spells', why: ['Its kind and tradition'] })
  assert.ok(s.importReport.spells.kept.some((k) => k.name === 'Cycle of Retribution' && k.from === 'Other Spells'))
})

// The cases below are not seen in any committed export. They follow the exporter's code as
// research/spellcasting-export-projection (sections 3 and 5) describes it, and say so here.
test('a spell written below its own rank, or a cantrip in a rank group, is left for Enter again (not seen in an export)', () => {
  const json = load('pathbuilder-exports/lithrei-woeborn')
  json.build.spellCasters[0].spells = [
    { spellLevel: 0, list: ['Bullhorn', 'Message'] },
    { spellLevel: 1, list: ['Resist Energy', 'Command'] },
    { spellLevel: 2, list: ['Light'] },
  ]
  const s = read(json)
  const left = s.importReport.left.map((l) => [l.name, l.why])
  assert.ok(left.some(([n, why]) => n === 'Resist Energy' && /below its own rank 2/.test(why)))
  assert.ok(left.some(([n, why]) => n === 'Light' && /a cantrip in a rank group/.test(why)))
  // What is legal still goes in.
  assert.deepEqual(names(value(s, 'spells:class:oracle:1')).sort(), ['Bullhorn', 'Command', 'Message'])
})

test('the animist\'s two Pathbuilder casters fill its two sources: the prepared list, and the apparitions its repertoire names', () => {
  const s = read(load('pathmuncher/exports/generated/animist-02'))
  assert.equal(s.view.casting.some((c) => c.unsupported), false)
  const prepared = s.view.casting.find((c) => c.key === 'class:animist')
  assert.deepEqual(names(prepared.prepared[1]), ['Sanctuary', 'Infuse Vitality'])
  const apparition = s.view.casting.find((c) => c.key === 'class:animist-apparition')
  assert.ok(apparition.repertoire[1].some((r) => r.name === 'Grim Tendrils'))
  // Which apparitions are attuned is guessed from the spells the file lists.
  assert.deepEqual(s.importReport.spells.guessed.find((g) => g.key === 'class:animist-apparition').why, ['Attuned apparitions'])
})

// F-spells-07 (#1048): Pathbuilder lists an eidolon's innate spells and some focus spells as casters of their own.
test('the Eidolon pseudo-caster fills the eidolon\'s innate spell choices, not a caster of its own', () => {
  const s = read(load('pathmuncher/exports/generated/summoner-06'))
  assert.equal(s.view.casting.some((c) => c.unsupported), false)
  const eidolon = s.view.character.pets.find((p) => p.kind === 'eidolon').eidolon
  assert.deepEqual(Object.values(eidolon.spells).map((x) => x.name).sort(), ['Forbidding Ward', 'Shield'])
  assert.deepEqual(s.importReport.spells.folded, [{ name: 'Eidolon', into: 'the eidolon\u2019s innate spells', spells: ['Shield', 'Forbidding Ward'] }])
})

test('an eidolon spell with no evolution feat to hold it is listed, not dropped', () => {
  // summoner-15: Magical Adept only, yet cantrips and spells of ranks 6 and 7.
  const s = read(load('pathmuncher/exports/generated/summoner-15'))
  assert.equal(s.view.casting.some((c) => c.unsupported), false)
  const left = s.importReport.left.map((l) => l.name)
  for (const name of ['Prestidigitation', 'Know the Way', 'Silver Spear', 'Execute']) assert.ok(left.includes(name), name)
  assert.deepEqual(s.importReport.spells.folded, [])
})

test('a re-imported CritCrafter summoner gains no caster', () => {
  const s = read(load('pathmuncher/exports/generated/summoner-09'))
  const again = read({ build: writePathbuilder(s.view).file.build })
  assert.equal(again.view.casting.length, s.view.casting.length)
  assert.equal(again.view.casting.some((c) => c.unsupported), false)
  assert.deepEqual(again.view.character.pets.find((p) => p.kind === 'eidolon').eidolon.spells, s.view.character.pets.find((p) => p.kind === 'eidolon').eidolon.spells)
})

test('the Focus Spells pseudo-caster\'s spells are read as focus spells', () => {
  const s = read(load('pathmuncher/exports/142926-wizard20'))
  // Its other casters are other findings'.
  assert.equal(s.view.casting.some((c) => c.name === 'Focus Spells'), false)
  const report = s.importReport.spells
  const focus = s.view.sheet.focus.spells.map((x) => x.name)
  const kept = report.kept.filter((k) => k.from === 'Focus').map((k) => k.name)
  for (const name of ['Magic\'s Vessel', 'Loremaster\'s Etude']) assert.ok(focus.includes(name) || kept.includes(name), name)
  // Nothing here grants them, so they are listed as Unsupported and not also as moved.
  assert.deepEqual(report.folded, [])
  // What nothing here grants goes back to Pathbuilder's own place for a spell without a tradition.
  assert.deepEqual(writePathbuilder(s.view).file.build.focus.Unassigned.General.focusSpells, ['Magic\'s Vessel', 'Loremaster\'s Etude'])
})

test('the Focus Spells pseudo-caster reports as moved only what a choice really grants', () => {
  const json = load('pathmuncher/exports/generated/wizard-04')
  json.build.spellCasters.push({ name: 'Focus Spells', spellcastingType: '', spells: [{ spellLevel: 1, list: ['Earthworks', 'Magic\'s Vessel'] }] })
  const report = read(json).importReport.spells
  assert.deepEqual(report.folded, [{ name: 'Focus Spells', into: 'the focus spells', spells: ['Earthworks'] }])
  assert.deepEqual(report.kept.filter((k) => k.from === 'Focus').map((k) => k.name), ['Magic\'s Vessel'])
})
