// The import report on real imports: the rules, the store and the library; only IndexedDB is in memory.
import test, { before, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadBundleFromDisk } from '../rules/bundleFromDisk.js'
import { rules } from '../rules/rules.js'
import { state, openSaved, writeSaved, documentSaved, setPick, clearSlot, optionsFor, choiceFor, engine, statusOf, attentionName } from '../store/index.js'
import { characterStore, STORES } from '../storage/characterStore.js'
import { memoryDatabase } from '../storage/database.js'
import { lib, nav, useStore, hold, shelve, current, save } from '../library/library.js'
import { readExport } from './pathbuilder.js'
import { choicesFor, petTodos, setChoice } from '../pets/pets.js'
import { cat, contents, moveItem } from '../gear/gear.js'
import { imp, submitId, finish, openReport, rep, items, left, flags, matchPb, ok, okAll, must, inGroup, goTo, confirmTitle, acceptName } from './imp.js'
import { sp, deletable } from '../spells/spells.js'

const fixture = (name) => JSON.parse(readFileSync(new URL(`../../../../../docs/critcrafter/fixtures/pathbuilder-exports/${name}.json`, import.meta.url), 'utf8'))
// The Pathmuncher exports hold one character under automatic bonus progression (jack-necromancer9).
const pathmuncher = (name) => JSON.parse(readFileSync(new URL(`../../../../../docs/critcrafter/fixtures/pathmuncher/exports/${name}.json`, import.meta.url), 'utf8'))
let bundle

before(async () => {
  bundle = rules.bundle.value = await loadBundleFromDisk()
  nav.open = (id, o = {}) => { if (!o.keep) shelve(id); else hold(id); lib.openId = id; if (!lib.openTabs.includes(id)) lib.openTabs.push(id) }
  nav.write = writeSaved
  nav.saved = documentSaved
})
beforeEach(() => {
  useStore(characterStore(memoryDatabase(STORES)))
  Object.assign(lib, { chars: [], extraFolders: [], openId: null, openTabs: [], drafts: {}, unsaved: [], picked: [], dirty: false, dlg: null, saveFailed: '' })
})

/** Import an export and put it on screen, as the editor does. */
function imported(json) {
  const read = readExport(json, bundle)
  finish({ from: 'pathbuilder', ...read })
  openSaved({ document: current.value.file, variantsFromImport: current.value.variantsFromImport })
  hold(lib.openId)
  openReport()
}
const byId = (id) => items.value.find((i) => i.id === id)
// The same free boost taken twice.
const illegal = () => { const json = fixture('anya'); json.build.abilities.breakdown.mapLevelledBoosts['1'] = ['Cha', 'Cha', 'Con', 'Dex']; return json }

test('a real import has a report, with what the rules leave open under Not chosen or Enter again', () => {
  imported(fixture('anya'))
  assert.ok(rep.value)
  assert.ok(items.value.length)
  for (const i of items.value) assert.ok(['enter', 'differ', 'choose', 'guess', 'kept'].includes(i.group), i.group)
  assert.ok(inGroup('guess').length)
})

test('Enter again must be filled in, and locks the switches until it is', async () => {
  const json = illegal()
  json.build.mods = { Will: { 'Item Bonus': 1 } }
  imported(json)
  const boosts = byId('left:boosts-1')
  assert.equal(boosts.group, 'enter')
  assert.equal(must(boosts), true)
  okAll()
  assert.equal(byId('left:boosts-1').done, false)
  const will = byId('save:will')
  assert.equal(will.wait, true)
  assert.match(will.why, /\+1 item bonus/)
  matchPb(will, true)
  assert.equal(state.overrides.length, 0)
  assert.equal(await save(), false)
  assert.equal(lib.dlg, null)
})

test('a number that differs follows the rules until switched, and the switch is a named custom modifier', () => {
  const json = fixture('anya')
  json.build.mods = { Will: { 'Item Bonus': 1 } }
  imported(json)
  const will = byId('save:will')
  assert.equal(will.group, 'differ')
  const rules = engine.value.byKey['save:will'].value
  matchPb(will, true)
  assert.equal(engine.value.byKey['save:will'].value, rules + 1)
  assert.equal(state.overrides[0].label, 'Custom modifier, to match Pathbuilder')
  assert.equal(byId('save:will').on, true)
  matchPb(byId('save:will'), false)
  assert.equal(engine.value.byKey['save:will'].value, rules)
  assert.equal(state.overrides.length, 0)
})

test('Finish and Save wait until all is settled and Needs attention is empty', async () => {
  imported(fixture('anya'))
  assert.ok(left.value + flags.value > 0)
  assert.equal(await save(), false)
  assert.equal(lib.dlg, null)
  // Everything that can only be filled in, filled with what the slot offers first.
  for (let round = 0; round < 40; round++) {
    const s = state.slots.find((x) => x.level <= state.level && ['todo', 'unmet', 'unchecked', 'shaky'].includes(x.status))
    if (!s) break
    fill(s)
  }
  for (let round = 0; round < 20 && petTodos.value.length; round++) {
    const row = petTodos.value[0]
    const pet = Object.keys(state.pets).find((id) => choicesFor(id).includes(row))
    setChoice(pet, row.key, fillPet(row))
  }
  okAll()
  assert.deepEqual(items.value.filter((i) => !i.done).map((i) => i.id), [])
  assert.equal(flags.value, 0)
  await save()
  assert.equal(lib.dlg?.kind, 'firstSave')
})

test('signature spells are one row a source, and can be accepted empty', () => {
  const json = fixture('anya')
  Object.assign(json.build, { class: 'Sorcerer', level: 3, feats: [], specials: ['Imperial'], keyability: 'cha' })
  imported(json)
  const rows = items.value.filter((i) => i.id.startsWith('signature:'))
  assert.equal(rows.length, 1)
  assert.equal(rows[0].group, 'choose')
  assert.equal(rows[0].done, false)
  ok(rows[0])
  assert.equal(byId(rows[0].id).done, true)
})

test('an Unsupported entry is listed, can be accepted, and keeps Pathbuilder\'s numbers', () => {
  const json = fixture('anya')
  json.build.ancestry = 'Grippli Mystery Folk'
  json.build.attributes.ancestryhp = 6
  imported(json)
  const [kept] = inGroup('kept')
  assert.equal(kept.title, 'Grippli Mystery Folk')
  assert.equal(must(kept), false)
  const hp = engine.value.byKey.hp
  assert.ok(hp.lines.some((l) => l.v === 6 && /from import \(unverified\)/.test(l.label)))
  assert.equal(byId('hp'), undefined)
  assert.ok(current.value.file.choices.slots.find((s) => s.value.unsupported).value.unsupported.pinned.length)
})

/** Answer a slot as a player might: the first of what it offers that the rules allow. */
function fill(s) {
  if (s.kind === 'feat' || s.kind === 'pick') {
    const taken = new Set(state.slots.map((x) => x.value))
    const option = optionsFor(s).find((o) => o.status === 'ok' && !taken.has(o.name))
    return option ? setPick(s, option.name) : clearSlot(s)
  }
  // A spell slot's shown value is not what the engine takes, so ask with nothing staged.
  const c = choiceFor(s, s.kind === 'spells' ? null : s.value)
  if (s.kind === 'boost') {
    const value = {}
    for (const g of c.groups.filter((x) => !x.missing)) value[g.key] = g.options.filter((a) => !(value[g.not] || []).includes(a)).slice(0, g.count)
    return setPick(s, value)
  }
  if (s.kind === 'skills') return setPick(s, c.options.filter((o) => !o.disabled && !o.why).map((o) => o.name).slice(0, c.count))
  if (s.kind === 'langs') return setPick(s, c.options.map((o) => o.name).slice(0, c.count))
  if (s.kind === 'spells') {
    const first = (cantrip, n) => c.options.filter((o) => o.status === 'ok' && !o.known && !o.rank === cantrip).slice(0, n)
    return setPick(s, [...first(true, c.cantrips), ...first(false, c.spells)].map((o) => o.id))
  }
  const option = c.options.find((o) => !o.disabled && !o.why)
  return setPick(s, option.name ?? option.label)
}
function fillPet(row) {
  if (row.kind === 'name' || row.kind === 'text') return 'Pip'
  const names = row.options.filter((o) => !o.disabled && !o.why).map((o) => o.name)
  return Array.isArray(row.value) || row.count > 1 ? names.slice(0, row.count) : names[0]
}

test('viewer answers for the Pathbuilder id are offered, and copied only when ticked', async (t) => {
  const id = '204815'
  const answers = fixture('summoner-eidolon-level5.answers')
  const stored = { [`critcrafter:petAnswers:${id}`]: JSON.stringify({ v: 1, pets: answers }) }
  const storage = { getItem: (k) => stored[k] ?? null, setItem: (k, v) => { stored[k] = v }, removeItem: (k) => { delete stored[k] } }
  const had = { fetch: globalThis.fetch, localStorage: Object.getOwnPropertyDescriptor(globalThis, 'localStorage') }
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true })
  globalThis.fetch = async () => new Response(JSON.stringify(fixture('summoner-eidolon-level5')), { status: 200 })
  t.after(() => {
    globalThis.fetch = had.fetch
    if (had.localStorage) Object.defineProperty(globalThis, 'localStorage', had.localStorage)
    else delete globalThis.localStorage
  })
  for (const pets of [true, false]) {
    await submitId(id)
    assert.equal(imp.err, '')
    assert.deepEqual([imp.confirm.dup, imp.confirm.pets, imp.confirm.src.copied.pets], [null, true, ['Eidolon']])
    finish(imp.confirm.src, { pets })
    openSaved({ document: current.value.file })
    hold(lib.openId)
    openReport()
    const preset = choicesFor('eidolon').find((c) => c.key === 'preset')
    assert.equal(preset.value, pets ? 'Brazen' : null)
    assert.deepEqual(rep.value.pets, pets ? ['Eidolon'] : undefined)
    assert.equal(!!byId('eidolon/preset'), !pets)
  }
})

test('a repeated Pathbuilder id asks about the library character, not the export\'s own name (#931)', async (t) => {
  const id = '204815'
  // Saved under a name of the user's own, as importing and saving it first would.
  lib.chars.push({ id: 'lib-1', name: 'Lithrei import y3o1', pathbuilderId: id, edited: Date.now() })
  const had = globalThis.fetch
  globalThis.fetch = async () => new Response(JSON.stringify(fixture('summoner-eidolon-level5')), { status: 200 })
  t.after(() => { globalThis.fetch = had })
  await submitId(id)
  assert.equal(imp.err, '')
  assert.equal(imp.confirm.dup, 'lib-1')
  const mine = lib.chars.find((c) => c.id === 'lib-1')
  assert.equal(confirmTitle(mine, imp.confirm.src), 'You already have “Lithrei import y3o1” (this import is “Fixture”)')
  // Called the same thing, both names are one: the prompt says it once.
  mine.name = imp.confirm.src.name
  assert.equal(confirmTitle(mine, imp.confirm.src), 'You already have “Fixture”')
  // A first import keeps its own wording.
  assert.equal(confirmTitle(null, imp.confirm.src), 'Import “Fixture”')
})

test('every kind of pet is in the report: what is not chosen, and what is kept by name', () => {
  imported(fixture('many-pets-oracle'))
  assert.ok(inGroup('kept').some((i) => i.title === 'Hosteling Statuette'))
  imported(fixture('animal-companions-incredible'))
  assert.ok(inGroup('choose').some((i) => i.id === 'companion/spec:0'))
})

test('spell slots that differ are listed with a switch that sets the slot modifiers', () => {
  // anya: a level 2 summoner whose file has 1 rank 1 slot where the table gives 2.
  imported(fixture('anya'))
  const row = byId('spellslots:class:summoner')
  assert.equal(row.group, 'differ')
  assert.deepEqual(row.slots, { 1: { rules: 2, pb: 1 } })
  assert.equal(engine.value.byKey['spell-slots:class:summoner:1'].value, 2)
  matchPb(row, true)
  assert.equal(engine.value.byKey['spell-slots:class:summoner:1'].value, 1)
  assert.equal(state.overrides[0].stat, 'spell-slots:class:summoner:1')
  assert.equal(state.overrides[0].label, 'Custom modifier, to match Pathbuilder')
  assert.equal(byId('spellslots:class:summoner').on, true)
  matchPb(byId('spellslots:class:summoner'), false)
  assert.equal(engine.value.byKey['spell-slots:class:summoner:1'].value, 2)
  assert.equal(state.overrides.length, 0)
})

test('a spell-slot row that differs opens the Spells tab, as a number row opens its breakdown (#933)', () => {
  imported(fixture('anya'))
  const row = byId('spellslots:class:summoner')
  // No stat of its own to inspect: the slots it is about live on the Spells tab.
  assert.equal(row.stat, null)
  assert.equal(row.tab, 'Spells')
  goTo(row)
  assert.equal(state.refTabReq, 'Spells')
})

test('a Lore the rules do not grant is named as a player reads it (#935)', () => {
  imported(fixture('taraan-skyseeker'))
  const titles = Object.fromEntries(inGroup('enter').map((i) => [i.id, i.title]))
  // The export writes this one in lowercase, unlike its other Lores.
  assert.equal(titles['left:lore:ancient mwangi expanse'], 'Ancient Mwangi Expanse Lore')
  // A Lore the export capitalises keeps its own capitals.
  assert.deepEqual(
    ['Architecture', 'Fey', 'Magambya'].map((name) => titles[`left:lore:${name}`]),
    ['Architecture Lore', 'Fey Lore', 'Magambya Lore'],
  )
})

test('an unsupported caster and spells outside the rules are listed as Unsupported', () => {
  imported(fixture('taraan-skyseeker'))
  const kept = inGroup('kept')
  // The dual class's Witch, kept as it came.
  assert.ok(kept.some((i) => i.id === 'kept:caster:custom:1' && i.title === 'Witch'))
  // A spell the rules bundle has no entry for, in the Cleric's own list.
  assert.ok(kept.some((i) => i.title === 'Dancing Lights' && i.pb === 'Cleric'))
  assert.equal(must(kept.find((i) => i.title === 'Witch')), false)
})

test('an accept button names the row apart when two rows share a name (#936)', () => {
  imported(fixture('taraan-skyseeker'))
  const witches = inGroup('kept').filter((i) => i.title === 'Witch')
  assert.deepEqual(witches.map((i) => acceptName(i)), ['Accept Witch, Second class, level 1', 'Accept Witch, Caster, kept as imported'])
  const lores = inGroup('kept').filter((i) => i.title === 'Additional Lore')
  assert.deepEqual(lores.map((i) => acceptName(i)), ['Accept Additional Lore, General Feat, level 1', 'Accept Additional Lore, Skill Feat, level 1'])
  // A row whose name is its own keeps the short name.
  assert.equal(acceptName(byId('kept:background')), 'Accept Archaeologist')
})

test('each kept spell has its own accept key, so ticking one leaves the rest waiting', () => {
  imported(fixture('taraan-skyseeker'))
  const titles = ['Torturous Trauma', 'Dancing Lights', 'Admonishing Ray', 'Helpful Steps']
  const rows = inGroup('kept').filter((i) => titles.includes(i.title))
  const ids = rows.map((i) => i.id)
  assert.equal(ids.length, 4)
  assert.equal(new Set(ids).size, 4)
  ok(rows[0])
  assert.deepEqual(ids.map((id) => byId(id).done), [true, false, false, false])
  ok(byId(rows[0].id))
  assert.deepEqual(ids.map((id) => byId(id).done), [false, false, false, false])
})

test('kept spells with the same name get distinct keys and are ticked separately', () => {
  imported(fixture('many-pets-oracle'))
  const flense = inGroup('kept').filter((i) => i.title === 'Flense')
  assert.equal(flense.length, 2)
  const ids = flense.map((i) => i.id)
  assert.equal(new Set(ids).size, 2)
  ok(flense[0])
  assert.deepEqual(ids.map((id) => byId(id).done), [true, false])
})

test('the level a spell was learned at is one Guessed row a source', () => {
  imported(fixture('lithrei-woeborn'))
  const rows = inGroup('guess').filter((i) => i.id.startsWith('spellguess:'))
  assert.equal(rows.length, 2) // one row a source that has spells: the Oracle, and Other Spells (its kind and tradition)
  const oracle = rows.find((i) => i.id === 'spellguess:class:oracle')
  assert.equal(oracle.title, 'Oracle spells')
  assert.equal(must(oracle), false)
  ok(oracle)
  assert.equal(byId('spellguess:class:oracle').done, true)
})

test('an unsupported caster shows in the Spells tab read-only, with its spells and its own slots', () => {
  imported(fixture('taraan-skyseeker'))
  const witch = sp.casters.find((c) => c.name === 'Witch')
  assert.equal(witch.type, 'unsupported')
  assert.equal(witch.custom, undefined)
  assert.equal(deletable(witch), true)
  assert.deepEqual(witch.slots, { 1: 3 })
  assert.ok(witch.spells.some((x) => x.n === 'True Strike' && x.r === 1))
  assert.ok(witch.spells.some((x) => x.n === 'Scatter Scree' && x.r === 0))
  // It asks for no signature spells: the file never holds them.
  assert.equal(items.value.some((i) => i.id === `signature:${witch.key}`), false)
})

test('gear the rules don\'t have is kept as it came, in the Gear tab', () => {
  imported(fixture('many-pets-oracle'))
  const rows = inGroup('kept').filter((i) => i.pb === 'Gear')
  assert.ok(rows.some((i) => i.title === 'Wasp Guard'))
  const row = rows.find((i) => i.title === 'Wasp Guard')
  assert.deepEqual([must(row), row.done], [false, false])
  goTo(row)
  assert.equal(state.refTabReq, 'Gear')
})

test('a container the rules do not have is a container on the Gear tab, with what was in it', () => {
  imported(fixture('many-pets-oracle'))
  const bag = state.gear.find((g) => g.name === 'Spacious Satchel')
  assert.ok(bag && bag.container, JSON.stringify(bag))
  // The screens read a container from the catalogue entry or, for an item the rules lack, from the row itself (#799).
  assert.equal(cat(bag).container.extradimensional, true)
  assert.ok(contents(bag).length > 0)
  // Moving it keeps it a container with its contents: what the import said of it is stored with it.
  moveItem(bag, 'stash')
  const moved = state.gear.find((g) => g.uid === bag.uid)
  assert.deepEqual([cat(moved).container.extradimensional, moved.in, contents(moved).length], [true, 'stash', contents(bag).length])
})

test('a character under Proficiency without Level is guessed, and the row opens Settings', () => {
  const json = fixture('anya')
  // The totals Pathbuilder precomputes without the level: a trained proficiency's +2, no level added (it is level 2).
  json.build.acTotal.acProfBonus = json.build.proficiencies.unarmored
  imported(json)
  assert.equal(state.variants.pwl, true)
  const row = byId('guess:proficiencyWithoutLevel')
  assert.equal(row.group, 'guess')
  assert.equal(row.title, 'Proficiency without level')
  assert.equal(row.done, false)
  goTo(row)
  assert.equal(state.settingsOpen, true)
})

test('a character under Automatic bonus progression is guessed, and the row opens Settings', () => {
  imported(pathmuncher('jack-necromancer9'))
  assert.equal(state.abp, true)
  const row = byId('guess:abp')
  assert.equal(row.group, 'guess')
  assert.equal(row.title, 'Automatic bonus progression')
  assert.equal(row.cc, 'On')
  assert.equal(row.done, false)
  goTo(row)
  assert.equal(state.settingsOpen, true)
})

test('an export without Automatic bonus progression does not list it as guessed', () => {
  imported(fixture('anya'))
  assert.equal(state.abp, false)
  assert.equal(byId('guess:abp'), undefined)
})

test('a Pathbuilder export with Free Archetype and Ancestry Paragon slots turns them on and says the import did', () => {
  imported(fixture('taraan-skyseeker'))
  assert.equal(state.variants.freeArchetype, true)
  assert.equal(state.variants.ancestryParagon, true)
  assert.deepEqual(state.variantsFromImport, ['freeArchetype', 'ancestryParagon'])
  assert.ok(state.slots.some((s) => s.variant === 'freeArchetype'))
})

test('a Pathbuilder export without those slots does not say the import turned them on', () => {
  imported(fixture('anya'))
  assert.deepEqual(state.variantsFromImport, [])
})

test('a skill picked twice names each choice in Needs attention and says why it is flagged (#937)', () => {
  imported(fixture('anya'))
  const flagged = state.slots.filter((s) => ['unmet', 'unchecked', 'shaky'].includes(statusOf(s)))
  const doubled = flagged.filter((s) => s.id.startsWith('ancestry-1#'))
  assert.deepEqual(doubled.map((s) => attentionName(s, flagged)), ['Natural Skill: skill one', 'Natural Skill: skill two'])
  assert.deepEqual(doubled.map((s) => s.problems.map((p) => p.why).join('; ')), ['already trained', 'each skill takes a different one'])
})
