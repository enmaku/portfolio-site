import test, { before, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadBundleFromDisk } from '../rules/bundleFromDisk.js'
import { rules } from '../rules/rules.js'
import { readExport } from '../importing/pathbuilder.js'
import { state, engine, openPreset, optionsFor, choiceFor, slotById, slotText, slotStatus, setPick, clearSlot, ackSlot, explain, undo, redo, revertTo, issues, todos, commit, startWalk, setModifier, setLevel, firstStep, LEVELS, openSaved, writeSaved, commitGear, proficiencyText, problemsOf, checksOf, neededBy, totalText, view, rowAnswer } from './index.js'

before(async () => { rules.bundle.value = await loadBundleFromDisk() })
beforeEach(() => openPreset('levelup', 'Pip'))

const openFixture = (name) => {
  const json = JSON.parse(readFileSync(new URL(`../../../../../docs/critcrafter/fixtures/pathmuncher/exports/generated/${name}.json`, import.meta.url), 'utf8'))
  openSaved({ document: readExport(json, rules.bundle.value).document })
}

test('opening a character fills the store and starts an empty undo stack', () => {
  assert.equal(state.ch.details.name, 'Pip')
  assert.equal(state.level, 5)
  assert.equal(state.history.length, 0)
  assert.equal(engine.value.byKey.ac.label, 'Armor Class')
  assert.equal(typeof engine.value.byKey.ac.value, 'number')
  assert.deepEqual(issues.value.map((s) => [s.id, explain(s)]), [])
  assert.ok(engine.value.weapons.length)
  assert.equal(engine.value.pets.length > 0, true)
})

test('an open choice offers options, and picking one by name settles it', () => {
  assert.ok(todos.value.some((s) => s.id === 'ancestry-5'))
  const o = optionsFor(slotById('ancestry-5')).find((x) => x.name === 'Clever Improviser')
  assert.equal(o.status, 'ok')
  assert.match(o.text(), /untrained/i)
  setPick(slotById('ancestry-5'), o.name)
  assert.equal(slotById('ancestry-5').value, 'Clever Improviser')
  assert.equal(slotStatus(slotById('ancestry-5')), 'ok')
})

test('undo, redo and revert walk the same stack', () => {
  setPick(slotById('ancestry-5'), 'Clever Improviser')
  clearSlot(slotById('general-3'))
  assert.equal(state.history.length, 2)
  undo()
  assert.equal(slotById('general-3').value, 'Toughness')
  redo()
  assert.ok(!slotById('general-3').value)
  revertTo(0)
  assert.equal(slotById('general-3').value, 'Toughness')
  assert.ok(!slotById('ancestry-5').value)
})

test('a change to the toy parts shares the undo stack with the picks', () => {
  setPick(slotById('ancestry-5'), 'Clever Improviser')
  commit('Bonus progression')
  state.gear[0].magic = { toy: true }
  setModifier('ac', 1, 'Armor Class', 'Test')
  assert.deepEqual(state.history.map((h) => h.label).slice(1), ['Bonus progression', state.history[2].label])
  undo(); undo()
  assert.equal(state.gear[0].magic, undefined)
  assert.equal(slotById('ancestry-5').value, 'Clever Improviser')
  redo()
  assert.deepEqual(state.gear[0].magic, { toy: true })
})

test('a walk through the steps is one history entry, and its last step can be dropped', () => {
  const walk = startWalk()
  setPick(slotById('ancestry-5'), 'Clever Improviser')
  walk.step()
  clearSlot(slotById('general-3'))
  walk.cancel()
  walk.finish()
  assert.equal(slotById('general-3').value, 'Toughness')
  assert.equal(slotById('ancestry-5').value, 'Clever Improviser')
  assert.equal(state.history.length, 1)
  undo()
  assert.ok(!slotById('ancestry-5').value)
})

test('a pick can be accepted as it is, and is then no longer an issue', () => {
  clearSlot(slotById('skill-4'))
  setPick(slotById('skill-4'), 'Quick Climb') // master in Athletics
  assert.deepEqual(issues.value.map((s) => s.id), ['skill-4'])
  assert.ok(explain(slotById('skill-4')))
  ackSlot(slotById('skill-4'))
  assert.deepEqual(issues.value, [])
})

test('a panel can ask what a boost answer would give before it is applied', () => {
  openPreset('new', '')
  assert.deepEqual(choiceFor(slotById('boosts-1'), { free: ['str', 'con'] }).attributes, { str: 1, dex: 0, con: 1, int: 0, wis: 0, cha: 0 })
  assert.equal(state.history.length, 0)
  assert.equal(engine.value.mods.Str, 0)
})

test('a custom modifier is a line of the Breakdown', () => {
  const before = engine.value.byKey['save:will'].value
  setModifier('save:will', 2, 'Will', 'Blessing')
  assert.equal(engine.value.byKey['save:will'].value, before + 2)
  assert.deepEqual(engine.value.byKey['save:will'].lines.filter((l) => l.override).map((l) => [l.label, l.v]), [['Blessing', 2]])
})

test('a blank character starts at level 1 with nothing chosen', () => {
  openPreset('new', '')
  assert.equal(state.level, 1)
  assert.equal(slotStatus(slotById('ancestry')), 'todo')
  assert.equal(slotText(slotById('ancestry')) || '', '')
})

test('a row with some answers in place but more to choose still reads as unfinished', () => {
  openPreset('new', '')
  setPick(slotById('class'), 'Wizard') // the class fixes Int; the boosts themselves are still to assign
  const boosts = () => slotById('boosts-1')
  assert.equal(slotStatus(boosts()), 'todo')
  assert.equal(slotText(boosts()), 'Int')
  assert.equal(rowAnswer(boosts()), 'Int, not selected', 'a screen reader hears the step is unfinished, not just its one answer')
  assert.equal(rowAnswer(boosts(), true), 'Int', 'the shared view says nothing about status')
  setPick(slotById('ancestry'), 'Dwarf')
  setPick(slotById('background'), 'Acrobat')
  setPick(boosts(), { ancestry: ['str'], background: ['dex'], backgroundFree: ['str'], class: ['int'], free: ['str', 'dex', 'con', 'wis'] })
  assert.equal(slotStatus(boosts()), 'ok')
  assert.equal(rowAnswer(boosts()), 'Str ×3, Dex ×2, Con ×2, Int, Wis ×2')
})

test('undo, redo and revert wait until a walk is finished', () => {
  setPick(slotById('ancestry-5'), 'Clever Improviser')
  const walk = startWalk()
  clearSlot(slotById('general-3'))
  commit('Bonus progression')
  state.abp = true
  undo(); redo(); revertTo(0)
  assert.ok(!slotById('general-3').value)
  assert.equal(state.abp, true)
  walk.finish()
  assert.equal(state.history.length, 2)
  undo()
  assert.equal(slotById('general-3').value, 'Toughness')
  assert.equal(state.abp, false)
  assert.equal(slotById('ancestry-5').value, 'Clever Improviser')
})

test('a level opens at its first unfinished step, or at its first step when it is finished', () => {
  openPreset('new', '')
  assert.equal(firstStep(1).id, 'details')
  assert.equal(firstStep(2), null, 'nothing to choose before there is a class')
  setPick(slotById('class'), 'Fighter')
  assert.deepEqual(LEVELS.filter((l) => !firstStep(l)), [], 'every level of a class has a step')
  assert.equal(firstStep(2).id, 'class-2')
  setPick(slotById('class-2'), 'Intimidating Strike')
  assert.equal(firstStep(2).id, 'skill-2')
  setPick(slotById('skill-2'), 'Assurance')
  assert.equal(firstStep(2).id, 'skill-2#assurance')
  setPick(slotById('skill-2#assurance'), 'Athletics')
  assert.equal(firstStep(2).id, 'class-2')
})

test('going down a level keeps what was picked above it, no longer counted as open', () => {
  openPreset('new', '')
  setPick(slotById('class'), 'Fighter')
  setLevel(3)
  setPick(slotById('general-3'), 'Toughness')
  setLevel(1)
  assert.equal(slotById('general-3').value, 'Toughness')
  assert.ok(todos.value.every((s) => s.level === 1))
})

test('an unmet prerequisite offers its repairs on the pick and on a staged entry', () => {
  openPreset('new', '')
  for (const [slot, name] of [['ancestry', 'Human'], ['class', 'Fighter']]) setPick(slotById(slot), name)
  setPick(slotById('class-2'), 'Wizard Dedication')
  const slot = slotById('class-2')
  assert.deepEqual(problemsOf(slot).flatMap((p) => p.fixes.map((f) => [f.label, f.open])), [['Edit level 1 boosts', 'boosts-1']])
  const staged = optionsFor(slot).find((o) => o.name === 'Wizard Dedication')
  assert.equal(checksOf(slot, staged)[0].fixes[0].open, 'boosts-1')
  assert.deepEqual(neededBy(slotById('class'), 'class:fighter'), [])
})

// #1043: the step dialog drops only the pick staged in it on Cancel, X or Escape; a repair made there stays.
const breakCurseWizard = () => {
  openPreset('new', '')
  setPick(slotById('class'), 'Wizard')
  setLevel(20)
  setPick(slotById('skills:class'), ['Arcana', 'Occultism'])
  setPick(slotById('skill-increase-3'), 'Arcana')
  setPick(slotById('skill-increase-5'), 'Occultism')
  setPick(slotById('skill-increase-7'), 'Arcana')
  setPick(slotById('skill-increase-9'), 'Occultism')
  setPick(slotById('skill-increase-11'), 'Stealth')
}
const changeToOccultism = (list) => list.flatMap((p) => p.fixes || []).find((f) => f.label === 'Change Skill increase (L5) from Athletics to Occultism')

test('a repair made in the step dialog stays when the dialog is cancelled', () => {
  breakCurseWizard()
  setPick(slotById('general-11'), 'Break Curse')
  setPick(slotById('skill-increase-5'), 'Athletics')
  assert.equal(slotStatus(slotById('general-11')), 'unmet')
  const walk = startWalk()
  changeToOccultism(problemsOf(slotById('general-11'))).run()
  walk.cancel()
  walk.finish()
  assert.equal(slotById('skill-increase-5').value, 'Occultism')
  assert.equal(slotStatus(slotById('general-11')), 'ok')
  undo()
  assert.equal(slotById('skill-increase-5').value, 'Athletics')
})

test('cancelling after a repair on a staged entry keeps the repair and drops the entry', () => {
  breakCurseWizard()
  setPick(slotById('skill-increase-5'), 'Athletics')
  const walk = startWalk()
  const staged = optionsFor(slotById('general-11')).find((o) => o.name === 'Break Curse')
  changeToOccultism(checksOf(slotById('general-11'), staged)).run()
  assert.equal(slotById('general-11').value, 'Break Curse', 'the dialog shows the entry taken')
  walk.cancel()
  walk.finish()
  assert.equal(slotById('skill-increase-5').value, 'Occultism')
  assert.ok(!slotById('general-11').value)
})

// #867: the trash button's clear ran the choose action on a slot the plan no longer has, which throws.
test('an orphaned pick is cleared by deleting it, as the "Remove this choice" repair does', () => {
  openPreset('new', '')
  setPick(slotById('class'), 'Kineticist')
  setPick(slotById('class:kinetic-gate#kineticGate'), 'Dual gate')
  setLevel(5)
  setPick(slotById('granted:class:kinetic-gate:elementOne'), 'Air Gate')
  setPick(slotById('granted:class:kinetic-gate:elementTwo'), 'Earth Gate')
  setPick(slotById('class:gates-threshold#gatesThreshold'), 'Expand the portal')
  const impulse = 'granted:class:gates-threshold:impulseExpand'
  setPick(slotById(impulse), 'Calcifying Sand')
  // Forking the path takes the expansion's slot away, and the pick stays as an orphan.
  setPick(slotById('class:gates-threshold#gatesThreshold'), 'Fork the path')
  assert.equal(slotById(impulse).orphan, true)
  assert.equal(slotById(impulse).value, 'Calcifying Sand')
  assert.deepEqual(problemsOf(slotById(impulse)).flatMap((p) => p.fixes.map((f) => f.label)), ['Remove this choice'])
  assert.doesNotThrow(() => clearSlot(slotById(impulse)))
  assert.equal(slotById(impulse), undefined)
  undo()
  assert.equal(slotById(impulse).value, 'Calcifying Sand')
  problemsOf(slotById(impulse))[0].fixes[0].run()
  assert.equal(slotById(impulse), undefined)
})

test('a choice inside what a feat grants sits under the feat, and takes a Lore by any name', () => {
  openPreset('new', '')
  setPick(slotById('class'), 'Fighter')
  setPick(slotById('skill-4'), 'Settlement Scholastics')
  const rows = state.slots.filter((s) => s.grantedBy === 'skill-4')
  assert.deepEqual(rows.map((s) => s.kind), ['sub', 'langs'])
  setPick(rows[0], 'Clockwork Lore')
  setPick(rows[1], ['Thieves\' Cant'])
  assert.deepEqual(rows.map((s) => slotText(slotById(s.id))), ['Clockwork Lore', 'Thieves\' Cant'])
  setPick(slotById('ancestry'), 'Dwarf')
  setLevel(4)
  assert.deepEqual(engine.value.languages, ['Common', 'Dwarven', 'Thieves\' Cant'])
})

test('a feat that trains a skill shows a typed Lore before it is applied', () => {
  openPreset('new', '')
  setPick(slotById('class'), 'Fighter')
  setPick(slotById('general-3'), 'Skill Training')
  const c = choiceFor(slotById('general-3#skill'), 'Clockwork Lore')
  assert.equal(c.filled, true)
  assert.ok(c.options.some((o) => o.name === 'Clockwork Lore' && !o.why))
  assert.equal(state.history.length, 2)
})

test('senses and other numbers the rules give reach the screens', () => {
  openPreset('new', '')
  setPick(slotById('ancestry'), 'Dwarf')
  assert.deepEqual(engine.value.senses, ['Darkvision'])
  assert.deepEqual([engine.value.weaknesses, engine.value.immunities, engine.value.conditional], [[], [], []])
})

// #875: Details "Depends on play" listed the raw ActiveEffectLike path ("initiative tiebreakPriority: 0") and the bare
// fact kind ("Critical (Weapon Expertise)") instead of plain wording.
test('"Depends on play" names the initiative tie rule in words, not its internal field', () => {
  openFixture('alchemist-03')
  const lines = engine.value.conditional
  const pilgrim = lines.find((c) => /Pilgrim's Token/.test(c))
  assert.ok(pilgrim, lines.join('\n'))
  assert.doesNotMatch(pilgrim, /tiebreakPriority/i)
  assert.match(pilgrim, /initiative/i)
  assert.match(pilgrim, /go first/i)
})

test('"Depends on play" says what critical specialization does for the weapons that qualify', () => {
  openFixture('swashbuckler-06')
  const lines = engine.value.conditional
  const critical = lines.find((c) => /Weapon Expertise/.test(c))
  assert.ok(critical, lines.join('\n'))
  assert.notEqual(critical, 'Critical (Weapon Expertise)')
  assert.match(critical, /critical specialization/i)
  assert.match(critical, /weapons/i)
  assert.match(critical, /expert/i)
})

// #877: a skill's Stylish Combatant line named the actions it helps with a stray trailing comma ("(Tumble Through,)").
test('Stylish Combatant names the actions it helps without a trailing comma', () => {
  const lines = (key) => engine.value.byKey[key].situational.map((s) => s.label)
  openFixture('swashbuckler-06')
  assert.ok(lines('skill:acrobatics').includes('Stylish Combatant (Tumble Through): +2 circumstance'), lines('skill:acrobatics').join('\n'))
  assert.ok(lines('skill:diplomacy').includes('Stylish Combatant (Bon Mot): +2 circumstance'), lines('skill:diplomacy').join('\n'))
  // Several actions still read as a list.
  openFixture('swashbuckler-03')
  assert.ok(lines('skill:deception').includes('Stylish Combatant (Create a Diversion, Feint): +2 circumstance'), lines('skill:deception').join('\n'))
})

test('a Speed that is not the land Speed reads as a distance, with its feet, like the header', () => {
  openPreset('new', '')
  setPick(slotById('ancestry'), 'Merfolk')
  const row = () => engine.value.byKey['speed:swim']
  assert.equal(row().label, 'Swim Speed')
  assert.equal(row().flat, true)
  assert.equal(totalText(row()), '25 ft')
  // A movement Speed still takes a modifier, which reads with its feet too.
  setModifier('speed:swim', 10, 'Swim Speed')
  assert.equal(totalText(row()), '35 ft')
})

// #873 review: a pet's land Speed is `pet:<pet>:speed`, and reads as a distance too.
test('a pet’s land Speed reads flat, with its feet, in the rows its card and the Breakdown share', () => {
  const row = () => engine.value.byKey['pet:companion:speed']
  assert.equal(row().label, 'Ashfang Speed')
  assert.equal(engine.value.pets.find((p) => p.id === 'companion').speeds[0].row.key, 'pet:companion:speed')
  assert.equal(row().flat, true)
  assert.equal(totalText(row()), '40 ft')
  assert.equal(String(row().value), '40')
})

test('an unarmed attack a feature gives is listed with the Strikes, and goes with it', () => {
  setPick(slotById('class'), 'Barbarian')
  setPick(slotById('granted:class:instinct'), 'Animal Instinct')
  setPick(slotById('granted:class:instinct#animalInstinct'), 'Bear')
  const jaws = () => engine.value.weapons.find((w) => w.name === 'Jaws')
  assert.ok(jaws().granted)
  assert.match(jaws().dmg, /d1[02]/)
  assert.ok(proficiencyText())
  undo()
  assert.equal(jaws(), undefined)
})

// #869: a Strike's situational lines that only say what something does (Sneak Attack's dice, critical specialization's sentence) ended
// with a modifier of 0; one worth a number still says how much.
test('a situational line that only says what a thing does says no amount', () => {
  const listed = (key) => engine.value.byKey[key].situational.map((l) => l.label)
  assert.ok(engine.value.rows.some((r) => r.situational.some((l) => l.label === 'Cooperative Nature: +4 circumstance to Aid')), 'a line worth a number keeps it')
  setPick(slotById('class'), 'Rogue')
  setPick(slotById('granted:class:rogues-racket'), 'Thief')
  const lines = listed(engine.value.weapons.find((w) => w.name === 'Dagger').key)
  assert.ok(lines.some((l) => l.startsWith('Damage, Sneak Attack: 2d6')), lines.join('\n'))
  assert.ok(lines.some((l) => l.startsWith('Damage, Critical specialization')), lines.join('\n'))
  assert.deepEqual(lines.filter((l) => l.endsWith(': +0')), [])
})

test("a custom modifier on a granted unarmed Strike's attack and damage survives save and reopen", async () => {
  const validate = await documentValidator()
  setPick(slotById('class'), 'Barbarian')
  setPick(slotById('granted:class:instinct'), 'Animal Instinct')
  setPick(slotById('granted:class:instinct#animalInstinct'), 'Bear')
  const jaws = () => engine.value.weapons.find((w) => w.name === 'Jaws')
  const read = () => [jaws().atk, engine.value.byKey['strike-damage:unarmed:instinct-jaws'].value]
  assert.equal(jaws().key, 'strike:unarmed:instinct-jaws')
  const [atk, dmg] = read()
  setModifier('strike:unarmed:instinct-jaws', 2, 'Jaws Strike', 'Blessing')
  setModifier('strike-damage:unarmed:instinct-jaws', 3, 'Jaws damage', 'Blessing')
  assert.deepEqual(read(), [atk + 2, dmg + 3])
  const saved = JSON.parse(JSON.stringify(writeSaved({ id: '6d2f9a71-3b84-4c0e-b1f5-0e8a7c3d2b44', now: '2026-12-25T18:00:00.000Z' })))
  assert.ok(validate(saved.document), JSON.stringify(validate.errors?.slice(0, 3)))
  openPreset('new', '')
  openSaved({ document: saved.document })
  assert.deepEqual(read(), [atk + 2, dmg + 3])
})

test('a saved character reopens with its gear, held and worn, with runes and coins; what it writes fits the schema', async () => {
  const validate = await documentValidator()
  for (const preset of ['levelup', 'import']) {
    openPreset(preset, 'Pip')
    commitGear('Runes', () => { state.gear[0].runes.pot = 2; state.money.gp = 7 })
    const saved = JSON.parse(JSON.stringify(writeSaved({ id: '6d2f9a71-3b84-4c0e-b1f5-0e8a7c3d2b44', now: '2026-12-25T18:00:00.000Z' })))
    assert.ok(validate(saved.document), JSON.stringify(validate.errors?.slice(0, 3)))
    const gearNow = () => JSON.parse(JSON.stringify({ gear: state.gear, money: state.money }))
    const was = gearNow()
    openPreset('new', '')
    openSaved(saved)
    assert.deepEqual(gearNow(), was, preset)
    openSaved({ document: saved.document })
    assert.deepEqual(state.gear.map((g) => [g.uid, g.on, g.runes.pot]), was.gear.map((g) => [g.uid, g.on, g.runes.pot]), `${preset}, without this browser's extras`)
  }
})

async function documentValidator() {
  const { default: Ajv2020 } = await import('ajv/dist/2020.js')
  const { default: addFormats } = await import('ajv-formats')
  const ajv = new Ajv2020({ strict: false })
  addFormats(ajv)
  return ajv.compile(JSON.parse(readFileSync(new URL('../../../../../public/critcrafter/schema/character/v1.json', import.meta.url), 'utf8')))
}

test('a domain the new deity no longer offers opens its step with the new options, and replacing it swaps the focus spell', () => {
  openPreset('new', 'Cleric')
  setPick(slotById('class'), 'Cleric')
  setPick(slotById('granted:class:deity-cleric'), 'Abadar')
  setPick(slotById('granted:class:doctrine'), 'Cloistered Cleric')
  const id = state.slots.find((s) => s.id.endsWith('#domainInitiate')).id
  setPick(slotById(id), 'Cities')
  const focus = () => view.value.sheet.focus.spells.map((s) => s.name)
  assert.deepEqual(focus(), ['Face in the Crowd'])
  setPick(slotById('granted:class:deity-cleric'), 'Arazni')
  const row = slotById(id)
  assert.equal(slotStatus(row), 'unmet')
  const { options, filled: isFilled } = choiceFor(row, row.value)
  assert.deepEqual(options.filter((o) => !o.why).map((o) => o.name), ['Confidence', 'Freedom', 'Pain', 'Protection'])
  assert.equal(isFilled, true, 'the stale pick is still shown until it is replaced')
  setPick(row, 'Confidence')
  assert.equal(slotStatus(slotById(id)), 'ok')
  assert.deepEqual(focus(), ['Veil of Confidence'])
})

test('an adapted cantrip the new tradition no longer offers opens its step with the new options', () => {
  openPreset('new', 'Wizard')
  setPick(slotById('class'), 'Wizard')
  setLevel(2)
  setPick(slotById('class-2'), 'Adapted Cantrip')
  setPick(slotById('class-2#adaptedCantripTradition'), 'Divine')
  setPick(slotById('class-2#cantrip'), 'Divine Lance')
  setPick(slotById('class-2#adaptedCantripTradition'), 'Occult')
  const row = slotById('class-2#cantrip')
  assert.equal(slotStatus(row), 'unmet')
  const { options, filled: isFilled } = choiceFor(row, row.value)
  assert.ok(options.some((o) => o.name === 'Daze' && !o.why))
  assert.ok(!options.some((o) => o.name === 'Divine Lance'))
  assert.equal(isFilled, true)
  setPick(row, 'Daze')
  assert.equal(slotStatus(slotById('class-2#cantrip')), 'ok')
})
