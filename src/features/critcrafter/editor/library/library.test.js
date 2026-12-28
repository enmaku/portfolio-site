// Saving, reopening and the Library, on the real rules and the real store of the editor; only IndexedDB is in memory.
import test, { before, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parse } from '@vue/compiler-dom'
import Ajv2020 from 'ajv/dist/2020.js'
import addFormats from 'ajv-formats'
import { loadBundleFromDisk } from '../rules/bundleFromDisk.js'
import { rules } from '../rules/rules.js'
import { state, view, engine, openPreset, openSaved, writeSaved, tableNow, keepOpen, reopenKept, undo, redo, documentSaved, renameCharacter, setPick, setModifier, commit, slotById, curHp } from '../store/index.js'
import { applyHp, setCond } from '../conditions/condActions.js'
import { sp } from '../spells/spells.js'
import { characterStore, STORES, StorageError } from '../storage/characterStore.js'
import { memoryDatabase } from '../storage/database.js'
import { lib, nav, useStore, useCloud, keepPlay, refresh, read, newChar, firstSave, save, saveAsCopy, setFolder, createFolder, renameFolder, deleteFolder, deleteFolderText, setAutosave, move, del, guard, markChanged, startSummaries, retryFailed, saveAway, openedToy, addEntry, openChar, goHome, closeTab, folders, listed, setSearch, shelve, hold, unshelve, isDraft, displayName, TABLE_STATE_KEPT, saveUnsaved, discardUnsaved, opensAddress } from './library.js'
import { storedFolders } from './local.js'
import { charName } from '../plan/details.js'

let store, said
before(async () => {
  rules.bundle.value = await loadBundleFromDisk()
  // What session/useOpenCharacter.js does, without a router.
  nav.open = (id, o = {}) => { if (!o.keep) shelve(id); else hold(id); lib.openId = id; if (!lib.openTabs.includes(id)) lib.openTabs.push(id) }
  nav.home = () => { shelve(); lib.openId = null }
  nav.keep = keepOpen
  nav.resume = reopenKept
  nav.notify = (m) => said.push(m)
  nav.write = writeSaved
  nav.name = () => state.ch?.details.name ?? null
  nav.table = tableNow
  nav.saved = (d) => { documentSaved(d); if (view.value.character.name !== d.meta.name) renameCharacter(d.meta.name) }
})
beforeEach(() => {
  said = []
  store = characterStore(memoryDatabase(STORES))
  useStore(store)
  Object.assign(lib, { chars: [], extraFolders: [], openId: null, openTabs: [], drafts: {}, unsaved: [], picked: [], dirty: false, dlg: null, saveFailed: '', ready: false })
})
async function reopen(id) { nav.open(id); openSaved(await read(id)); hold(id); lib.dirty = false }
/** A new character on screen with something done to it: untouched, it has nothing to lose (#844). */
function newOnScreen(name = '') {
  newChar(); openedToy(); openPreset('new', name); hold(lib.openId); lib.dirty = true
}
/** Switch to an open tab, loading it as session/useOpenCharacter.js does. */
async function show(id) {
  openChar(id)
  const back = await unshelve(id)
  if (back) back(); else { openSaved(await read(id)); hold(id) }
}
const numbers = () => Object.fromEntries(engine.value.rows.map((r) => [r.key, r.value]))
async function fighter() {
  newChar()
  openedToy(); openPreset('new', ''); hold(lib.openId)
  setPick(slotById('ancestry'), 'Human'); setPick(slotById('class'), 'Fighter'); setModifier('ac', 1, 'Armor Class', 'Charm')
  await firstSave('browser', 'Brakka')
  return lib.openId
}

test('a new character asks for a name and a place, is listed, and reopens as it was', async () => {
  newChar()
  openedToy(); openPreset('new', ''); hold(lib.openId)
  setPick(slotById('class'), 'Fighter')
  assert.equal(await save(), false)
  assert.equal(lib.dlg.kind, 'firstSave')
  assert.deepEqual(await store.list(), [])
  await firstSave('browser', ' Brakka ')
  const id = lib.openId
  assert.match(id, /^[0-9a-f-]{36}$/)
  assert.deepEqual(lib.chars.map((c) => [c.id, c.name, c.cls, c.level, c.where]), [[id, 'Brakka', 'Fighter', 1, 'browser']])
  assert.equal(lib.dirty, false)
  commit('Gold +5'); state.money.gp += 5
  applyHp('self', 'damage', 4)
  assert.equal(await save(), true)
  const was = [numbers(), JSON.stringify(state.slots), JSON.stringify(state.money), curHp(), JSON.stringify(state.gear)]
  // Another page: nothing but the store is left.
  Object.assign(lib, { chars: [], openId: null })
  openPreset('import', 'Someone else')
  lib.openTabs = []
  await refresh()
  assert.deepEqual(lib.chars.map((c) => [c.id, c.name, c.cls]), [[id, 'Brakka', 'Fighter']])
  await reopen(id)
  assert.deepEqual([numbers(), JSON.stringify(state.slots), JSON.stringify(state.money), curHp(), JSON.stringify(state.gear)], was)
  assert.equal(state.history.length, 0)
})

test('a sample with everything on it reopens the same, spells and pets included', async () => {
  newChar(); openedToy()
  openPreset('levelup', 'Pip'); hold(lib.openId)
  await firstSave('browser', 'Pip')
  const was = [numbers(), JSON.stringify(state.slots), JSON.stringify(state.pets)]
  openPreset('new', '')
  await reopen(lib.openId)
  assert.deepEqual([numbers(), JSON.stringify(state.slots), JSON.stringify(state.pets)], was)
})

test('custom modifiers and their notes are saved in the published format and reopen, a weapon\'s damage included', async () => {
  newChar(); openedToy()
  openPreset('levelup', 'Pip'); hold(lib.openId)
  const [{ key }] = engine.value.weapons
  const { dmgKey } = engine.value.byKey[key]
  setModifier(key, 1, 'Strike', undefined, 'blessed')
  setModifier(dmgKey, 2, 'Damage', undefined, 'flaming oil')
  setModifier('ac', -1, 'Armor Class', 'Cursed ring', 'until removed')
  const custom = () => [engine.value.byKey[key].lines, engine.value.byKey[key].dmgLines, engine.value.byKey.ac.lines]
    .map((lines) => lines.filter((l) => l.custom).map((l) => [l.label, l.v ?? l.text, l.note]))
  const was = [numbers(), engine.value.byKey[dmgKey].value, custom()]
  await firstSave('browser', 'Pip')

  const { document } = await store.load(lib.openId)
  const ajv = new Ajv2020({ strict: false })
  addFormats(ajv)
  const valid = ajv.compile(JSON.parse(readFileSync(new URL('../../../../../public/critcrafter/schema/character/v1.json', import.meta.url), 'utf8')))
  assert.ok(valid(document), JSON.stringify(valid.errors))
  assert.deepEqual(document.choices.modifiers.map((m) => [m.stat, m.amount, m.note]).sort(), [['ac', -1, 'until removed'], [key, 1, 'blessed'], [dmgKey, 2, 'flaming oil']].sort())

  openPreset('new', '')
  await reopen(lib.openId)
  assert.deepEqual([numbers(), engine.value.byKey[dmgKey].value, custom()], was)
  assert.deepEqual(custom()[1], [['Custom modifier', '+2', 'flaming oil']])
})

test('hit points and other table state are kept beside the document, not in it', async () => {
  const id = await fighter()
  applyHp('self', 'damage', 4)
  await save()
  const { document, table } = await store.load(id)
  assert.ok(table.toy)
  assert.equal(table.play.hp.damage, 4)
  assert.doesNotMatch(JSON.stringify(document), /hpCur|"toy"|folder|autosave|shareKey/)
})

test('edits made while a save runs are saved too', async () => {
  const id = await fighter()
  setModifier('ac', 2, 'AC'); markChanged()
  setModifier('ac', 3, 'AC'); markChanged()
  await new Promise((r) => guard(r))
  assert.equal(lib.dirty, false)
  assert.deepEqual((await store.load(id)).document.choices.modifiers.map((m) => m.amount), [3])
})

test('without Autosave a change waits for a save, and leaving asks', async () => {
  const id = await fighter()
  setAutosave(lib.chars[0], false)
  setModifier('ac', 2, 'AC'); markChanged()
  assert.equal(lib.dirty, true)
  guard(() => assert.fail('left without asking'))
  assert.equal(lib.dlg.kind, 'unsaved')
  setAutosave(lib.chars[0], true)
  await new Promise((r) => { lib.dlg = null; guard(r) })
  assert.equal(lib.dirty, false)
  assert.equal((await store.load(id)).entry.meta.autosave, true)
})

test('a character that another tab saved is not overwritten without asking', async () => {
  const id = await fighter()
  const theirs = (await store.load(id)).document
  await store.save({ document: { ...theirs, meta: { ...theirs.meta, name: 'Theirs' } } })
  setModifier('ac', 2, 'AC')
  assert.equal(await save(), false)
  assert.equal(lib.dlg.kind, 'conflict')
  assert.equal(lib.dirty, true)
  assert.equal((await store.load(id)).document.meta.name, 'Theirs')
  await saveAsCopy()
  assert.deepEqual((await store.list()).map((e) => e.summary.name).sort(), ['Brakka (copy)', 'Theirs'])
  assert.notEqual(lib.openId, id)
  const mine = await store.load(lib.openId)
  assert.equal(mine.document.choices.modifiers[0].amount, 2)
  // Overwrite: over whatever is there.
  await store.save({ document: mine.document })
  assert.equal(await save(), false)
  assert.equal(await save({ force: true }), true)
  assert.equal(await save(), true)
})

test('a browser that cannot store says so, and the character stays open and unsaved', async () => {
  useStore(characterStore(async () => { throw Object.assign(new Error(), { name: 'QuotaExceededError' }) }))
  newChar(); openedToy(); openPreset('new', ''); hold(lib.openId)
  await firstSave('browser', 'Brakka')
  assert.equal(lib.openId, 'new')
  assert.deepEqual(lib.chars, [])
  assert.match(said.at(-1), /storage is full/)
  useStore(store)
  await firstSave('browser', 'Brakka')
  useStore(characterStore(async () => { throw new Error('no') }))
  markChanged(); await new Promise((r) => setTimeout(r, 5))
  assert.equal(lib.saveFailed, 'unavailable')
  assert.equal(lib.dirty, true)
})

test('duplicate, folders, and delete change what is stored', async () => {
  const id = await fighter()
  setFolder(id, 'Vaults')
  await saveAsCopy(id)
  const copy = lib.chars.find((c) => c.id !== id)
  assert.deepEqual([copy.name, copy.folder, copy.cls], ['Brakka (copy)', 'Vaults', 'Fighter'])
  assert.equal(lib.openId, id)
  renameFolder('Vaults', 'Crypts')
  await store.list()
  assert.deepEqual((await store.list()).map((e) => e.meta.folder), ['Crypts', 'Crypts'])
  deleteFolder('Crypts')
  assert.deepEqual((await store.list()).map((e) => e.meta.folder), ['', ''])
  await del(id)
  assert.equal(lib.openId, null)
  assert.deepEqual((await store.list()).map((e) => e.id), [copy.id])
  assert.deepEqual(lib.chars.map((c) => c.id), [copy.id])
})

test('the list follows other tabs, and keeps the character that is open here', async () => {
  const id = await fighter()
  addEntry({ name: 'Toy', preset: 'import' })
  const { document } = await store.load(id)
  const other = '0c3f9a71-3b84-4c0e-b1f5-0e8a7c3d2b44'
  await store.save({ document: { ...document, id: other, meta: { ...document.meta, name: 'Other tab' } } })
  await store.remove(id)
  await refresh()
  assert.deepEqual(lib.chars.map((c) => c.name), ['Brakka', 'Toy', 'Other tab'])
  nav.home()
  await refresh()
  assert.deepEqual(lib.chars.map((c) => c.name), ['Toy', 'Other tab'])
})

const amounts = () => state.overrides.map((o) => o.delta)

test('each tab keeps its own undo and unsaved changes while another is on screen', async () => {
  const a = await fighter()
  setAutosave(lib.chars[0], false)
  setModifier('ac', 2, 'AC'); markChanged()
  const b = await fighter()
  assert.equal(lib.dlg, null, 'switching tabs does not ask')
  assert.deepEqual([lib.openTabs, lib.unsaved, lib.dirty], [[a, b], [a], false])
  setModifier('ac', 3, 'AC'); markChanged()
  await show(a)
  assert.deepEqual([amounts(), lib.dirty, lib.unsaved], [[2], true, []])
  undo()
  assert.deepEqual(amounts(), [1])
  redo()
  assert.equal(await save(), true)
  undo()
  assert.deepEqual(amounts(), [1], 'undo survives a save')
  await show(b)
  assert.deepEqual(amounts(), [3])
  undo()
  assert.deepEqual(amounts(), [1])
})

test('an address for a character this browser does not have lands on the Library and says so (F-shell-04)', async () => {
  // What session/useOpenCharacter.js does with the route, without a router.
  const id = await fighter()
  said.length = 0
  assert.deepEqual([opensAddress(id), lib.openId, lib.openTabs], [true, id, [id]])
  assert.deepEqual(said, [])
  nav.home()
  assert.deepEqual([opensAddress(''), lib.openId], [true, null], 'the Library is an address of its own')
  assert.deepEqual(said, [])
  // A bookmark of a character deleted long ago, or another computer's character address.
  assert.deepEqual([opensAddress('0c3f9a71-3b84-4c0e-b1f5-0e8a7c3d2b44'), lib.openId], [false, null])
  assert.deepEqual(said, ["Couldn't open this character. It isn't in this browser."])
  // A viewer link still being read is not a character this browser should have: nothing is said of it.
  nav.home()
  assert.deepEqual([opensAddress('shared'), lib.openId], [false, null])
  assert.equal(said.length, 1)
})

test('a tab whose stored copy moved on is read again, unless it has unsaved changes', async () => {
  const a = await fighter()
  goHome()
  const { document } = await store.load(a)
  await store.save({ document: { ...document, meta: { ...document.meta, name: 'Theirs' } } })
  await show(a)
  assert.equal(view.value.character.name, 'Theirs')
  assert.equal(state.history.length, 0)
})

test('a new character whose rules never loaded closes at once, with nothing to save (F-shell-01)', async () => {
  // The download failed, so session/useOpenCharacter.js never loads the character into the store: there is nothing to lose.
  newChar()
  assert.deepEqual([lib.dirty, lib.openId], [false, 'new'])
  assert.equal(await save(), false)
  assert.equal(lib.dlg, null, 'no Save character dialog')
  assert.match(said.at(-1), /hasn't loaded/)
  closeTab(lib.openId)
  assert.deepEqual([lib.openId, lib.openTabs, lib.drafts, lib.dlg], [null, [], {}, null])
})

test('a new character nothing was done to has no unsaved changes, and its tab closes at once', async () => {
  newChar(); openedToy(); openPreset('new', ''); hold(lib.openId)
  const id = lib.openId
  assert.equal(lib.dirty, false, 'creating it is not an edit')
  closeTab(id)
  assert.equal(lib.dlg, null, 'there is nothing to lose, so nothing is asked')
  assert.deepEqual([lib.openTabs, Object.keys(lib.drafts), lib.openId], [[], [], null])
})

test('a new character asks before closing once something was done to it', async () => {
  newChar(); openedToy(); openPreset('new', ''); hold(lib.openId)
  const id = lib.openId
  setPick(slotById('ancestry'), 'Human'); markChanged() // an edit, as the editor's watcher marks it
  assert.equal(lib.dirty, true)
  closeTab(id)
  assert.equal(lib.dlg.kind, 'unsaved')
  lib.dirty = false; lib.dlg.then(); lib.dlg = null // "Don't save"
  assert.deepEqual([lib.openTabs, lib.openId], [[], null])
})

test('a new character with only a play change has something to lose, so closing it asks', async () => {
  newChar(); openedToy(); openPreset('new', ''); hold(lib.openId)
  const id = lib.openId
  setCond('self', 'frightened', 1); keepPlay() // play, as the editor's play watcher keeps it
  assert.equal(lib.dirty, true, 'a condition on it is something to lose')
  closeTab(id)
  assert.equal(lib.dlg.kind, 'unsaved')
  lib.dirty = false; lib.dlg.then(); lib.dlg = null // "Don't save"
  assert.deepEqual([lib.openTabs, lib.openId], [[], null])
})

test('several never-saved characters can be open, and closing one with changes asks', async () => {
  newChar(); openedToy(); openPreset('new', 'One'); hold(lib.openId)
  setPick(slotById('ancestry'), 'Human'); markChanged() // One has something to lose
  newChar(); openedToy(); openPreset('new', 'Two'); hold(lib.openId)
  const [one, two] = lib.openTabs
  assert.ok(isDraft(one) && isDraft(two) && one !== two)
  closeTab(one)
  await new Promise((r) => setTimeout(r, 5))
  const back = await unshelve(one); back()
  assert.deepEqual([lib.openId, lib.dlg.kind, view.value.character.name], [one, 'unsaved', 'One'])
  lib.dirty = false; lib.dlg.then(); lib.dlg = null
  assert.deepEqual([lib.openTabs, Object.keys(lib.drafts)], [[two], [two]])
})

test('several characters are duplicated, moved to a folder and deleted at once, with their table state', async () => {
  const a = await fighter()
  applyHp('self', 'damage', 4)
  await save()
  const b = await fighter()
  await saveAsCopy([a, b])
  assert.equal(lib.chars.length, 4)
  setFolder([a, b], 'Vaults')
  assert.deepEqual(lib.chars.map((c) => c.folder), ['Vaults', 'Vaults', '', ''])
  lib.picked = [a, b]
  await del([a, b])
  assert.deepEqual([await store.load(a), lib.openTabs, lib.picked], [null, [], []])
  assert.equal((await store.list()).length, 2)
})

/** A played character: hurt, frightened and with a slot spent, all saved. */
async function played() {
  const id = await fighter()
  applyHp('self', 'damage', 4)
  setCond('self', 'frightened', 1)
  sp.used['wiz:1:0'] = true
  await save()
  return id
}
const unplayed = async (id) => {
  const { table } = await store.load(id)
  assert.equal(table.play, undefined)
  assert.deepEqual(JSON.parse(table.toy.spells).used, {})
}

test('a duplicate has no table state, and the original keeps its own', async () => {
  const id = await played()
  await saveAsCopy(id)
  await unplayed(lib.chars[1].id)
  assert.equal((await store.load(id)).table.play.hp.damage, 4)
})

test('Save as copy goes on with a copy that has no table state, on screen as well', async () => {
  const id = await played()
  const full = curHp() + 4
  setAutosave(lib.chars[0], false)
  setModifier('ac', 2, 'AC'); markChanged()
  await saveAsCopy()
  const copy = lib.openId
  assert.notEqual(copy, id)
  await unplayed(copy)
  await show(copy)
  assert.deepEqual([curHp(), state.conds.self, sp.used], [full, [], {}])
  assert.deepEqual([lib.dirty, lib.unsaved], [false, []])
  assert.deepEqual((await store.load(copy)).document.choices.modifiers.map((m) => m.amount), [2])
  assert.equal((await store.load(id)).table.play.hp.damage, 4)
  assert.deepEqual((await store.load(id)).document.choices.modifiers.map((m) => m.amount), [1])
})

test('edits made while Save as copy runs end up in the copy', async () => {
  const id = await fighter()
  setAutosave(lib.chars[0], false)
  const copying = saveAsCopy()
  setModifier('ac', 3, 'AC'); markChanged()
  await copying
  assert.notEqual(lib.openId, id)
  assert.deepEqual((await store.load(lib.openId)).document.choices.modifiers.map((m) => m.amount), [3])
  assert.equal(lib.dirty, false)
})

test('the first browser save asks for persistent storage, once', async (t) => {
  let asked = 0
  const was = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { storage: { persist: async () => { asked++ } } } })
  t.after(() => Object.defineProperty(globalThis, 'navigator', was))
  await fighter()
  await fighter()
  assert.equal(asked, 1)
})

/* ---------- cloud characters (#752): the cloud is another store, here in memory; the real one is tested with the rules ---------- */
function withCloud() {
  const cloud = characterStore(memoryDatabase(STORES))
  useStore(store, cloud)
  return cloud
}

test('a character saved to the cloud goes there and nowhere else, autosaves, and reopens with its folder and table state', async () => {
  const cloud = withCloud()
  newChar(); openedToy(); openPreset('new', ''); hold(lib.openId)
  setPick(slotById('class'), 'Fighter')
  await firstSave('cloud', 'Brakka')
  const id = lib.openId
  setFolder(id, 'Vaults')
  setModifier('ac', 2, 'AC'); markChanged()
  await new Promise((r) => setTimeout(r, 5))
  applyHp('self', 'damage', 4); keepPlay()
  await new Promise((r) => setTimeout(r, 5))
  assert.deepEqual([await store.list(), lib.dirty, lib.saveFailed], [[], false, ''])
  const was = numbers()
  // Another computer.
  Object.assign(lib, { chars: [], openId: null, openTabs: [] })
  useStore(characterStore(memoryDatabase(STORES)))
  await useCloud(cloud, 'ann')
  assert.deepEqual(lib.chars.map((c) => [c.id, c.name, c.folder, c.where]), [[id, 'Brakka', 'Vaults', 'cloud']])
  await reopen(id)
  assert.deepEqual([numbers(), curHp()], [was, 10 - 4])
})

test('a cloud that refuses a save says why, and nothing is lost', async () => {
  let refusal = 'limit'
  const inner = withCloud()
  useStore(store, { ...inner, save: async (...args) => { if (refusal) throw new StorageError(refusal); return inner.save(...args) } })
  newOnScreen()
  await save()
  await firstSave('cloud', 'Brakka')
  assert.deepEqual([lib.openId, lib.chars, lib.dlg.kind, lib.dirty], ['new', [], 'firstSave', true])
  assert.match(said.at(-1), /holds 100 characters/)
  refusal = ''
  await firstSave('cloud', 'Brakka')
  refusal = 'too-large'
  setModifier('ac', 2, 'AC'); markChanged()
  await new Promise((r) => setTimeout(r, 5))
  assert.deepEqual([lib.saveFailed, lib.dirty, amounts()], ['too-large', true, [2]])
})

test('signing in as someone else drops the other account\'s characters from the list', async () => {
  const ann = withCloud()
  await useCloud(ann, 'ann')
  newChar(); openedToy(); openPreset('new', ''); hold(lib.openId)
  await firstSave('cloud', 'Brakka')
  nav.home()
  await useCloud(null)
  assert.deepEqual(lib.chars.map((c) => c.name), ['Brakka'], 'signed out it stays, greyed')
  await useCloud(characterStore(memoryDatabase(STORES)), 'bob')
  assert.deepEqual([lib.chars, lib.openTabs], [[], []])
})

/* ---------- #753: moving, failed saves, signed out ---------- */
const tick = () => new Promise((r) => setTimeout(r, 5))
/** A cloud that can be made to stop answering. */
function flakyCloud() {
  const inner = characterStore(memoryDatabase(STORES))
  const net = { down: false }
  const cloud = Object.fromEntries(Object.entries(inner).map(([k, f]) => [k, async (...a) => { if (net.down) throw new StorageError('cloud'); return f(...a) }]))
  return { inner, cloud, net }
}
async function signedIn() {
  const c = flakyCloud()
  useStore(store, c.cloud)
  lib.signedIn = true
  await useCloud(c.cloud, 'ann')
  return c
}
const gate = () => { nav.cloudGate = () => true }

test('characters move between this browser and the cloud with their table state, and are never in both', async () => {
  gate()
  const { inner } = await signedIn()
  const id = await played()
  const hp = curHp()
  assert.equal(await move(id, 'cloud'), true)
  assert.deepEqual([await store.list(), (await inner.list()).map((e) => e.id), lib.chars.map((c) => c.where)], [[], [id], ['cloud']])
  assert.equal((await inner.load(id)).table.play.hp.damage, 4)
  // The open tab goes on with it, without a conflict.
  setModifier('ac', 2, 'AC')
  assert.equal(await save(), true)
  assert.equal(lib.dlg, null)
  assert.equal(await move(id, 'browser'), true)
  assert.deepEqual([(await store.list()).map((e) => e.id), await inner.list(), lib.chars.map((c) => c.where), curHp()], [[id], [], ['browser'], hp])
})

test('a tab with unsaved changes moves too, and saves them to the new place', async () => {
  gate()
  const { inner } = await signedIn()
  const id = await fighter()
  setAutosave(lib.chars[0], false)
  setModifier('ac', 2, 'AC'); markChanged()
  goHome()
  await move(id, 'cloud')
  await show(id)
  assert.equal(lib.dirty, true)
  assert.equal(await save(), true)
  assert.deepEqual((await inner.load(id)).document.choices.modifiers.map((m) => m.amount), [2])
})

test('a move that fails says so and changes nothing', async () => {
  gate()
  const { net } = await signedIn()
  const id = await fighter()
  net.down = true
  assert.equal(await move(id, 'cloud'), false)
  // Whether it arrived can't be asked, so that isn't claimed either.
  assert.match(said.at(-1), /Couldn't tell whether “Brakka” moved/)
  assert.deepEqual([(await store.list()).length, lib.chars[0].where], [1, 'browser'])
})

test('a move to a full account says why', async () => {
  gate()
  const { cloud } = flakyCloud()
  useStore(store, { ...cloud, save: async () => { throw new StorageError('limit') } })
  const id = await fighter()
  assert.equal(await move(id, 'cloud'), false)
  assert.match(said.at(-1), /“Brakka” wasn't moved. Your account holds 100/)
  assert.deepEqual([(await store.list()).length, lib.chars[0].where], [1, 'browser'])
})

test('a failed cloud save is made again, on screen or in another tab, once the cloud answers', async () => {
  const { inner, net } = await signedIn()
  const amountsIn = async (id) => (await inner.load(id)).document.choices.modifiers.map((m) => m.amount)
  const a = await fighter()
  await move(a, 'cloud')
  net.down = true
  setModifier('ac', 2, 'AC'); markChanged()
  await tick()
  assert.deepEqual([lib.saveFailed, lib.dirty], ['cloud', true])
  net.down = false
  await retryFailed()
  assert.deepEqual([lib.saveFailed, lib.dirty, await amountsIn(a)], ['', false, [2]])

  net.down = true
  setModifier('ac', 3, 'AC'); markChanged()
  await tick()
  goHome()
  await retryFailed()
  assert.deepEqual(lib.unsaved, [a], 'still down: the tab keeps them')
  net.down = false
  await retryFailed()
  assert.deepEqual([lib.unsaved, await amountsIn(a)], [[], [3]])
  await show(a)
  assert.deepEqual([amounts(), lib.dirty], [[3], false])
  undo()
  assert.deepEqual(amounts(), [2], 'the tab kept its undo')
  assert.equal(await save(), true)
})

test('a retry that finds the character changed elsewhere leaves the choice to the user', async () => {
  const { inner, net } = await signedIn()
  const a = await fighter()
  await move(a, 'cloud')
  net.down = true
  setModifier('ac', 2, 'AC'); markChanged()
  await tick()
  goHome()
  const { document } = await inner.load(a)
  await inner.save({ document: { ...document, meta: { ...document.meta, name: 'Theirs' } } })
  net.down = false
  await retryFailed()
  assert.deepEqual([lib.unsaved, await saveAway(a), (await inner.load(a)).document.meta.name], [[a], false, 'Theirs'])
  await show(a)
  assert.equal(await save(), false)
  assert.equal(lib.dlg.kind, 'conflict')
})

/* ---------- #973: the unsaved-changes question's own answers ---------- */
test('answering Save while the cloud cannot be reached keeps the question open and says the save failed', async () => {
  const { inner, net } = await signedIn()
  const id = await fighter()
  await move(id, 'cloud')
  net.down = true
  setModifier('ac', 2, 'AC'); markChanged() // Autosave tries and fails: the red Save button
  await tick()
  assert.deepEqual([lib.saveFailed, lib.dirty], ['cloud', true])
  closeTab(id)
  assert.equal(lib.dlg.kind, 'unsaved')
  assert.equal(await saveUnsaved(), false)
  // The question stays, says why, and the tab keeps the change rather than closing as if it was stored.
  assert.deepEqual([lib.dlg.kind, lib.dlg.failed, lib.openTabs.includes(id), lib.dirty], ['unsaved', true, true, true])
  assert.deepEqual((await inner.load(id)).document.choices.modifiers.map((m) => m.amount), [1])
  // Answered again once the cloud answers: the save goes through, and the tab closes.
  net.down = false
  assert.equal(await saveUnsaved(), true)
  assert.deepEqual([lib.dlg, lib.openId, lib.openTabs.includes(id)], [null, null, false])
  assert.deepEqual((await inner.load(id)).document.choices.modifiers.map((m) => m.amount), [2])
})

test('answering Don\'t save throws the changes away and closes the tab', async () => {
  const id = await fighter()
  setAutosave(lib.chars[0], false)
  setModifier('ac', 2, 'AC'); markChanged()
  closeTab(id)
  assert.equal(lib.dlg.kind, 'unsaved')
  discardUnsaved()
  assert.deepEqual([lib.dlg, lib.openId, lib.openTabs.includes(id), lib.dirty], [null, null, false, false])
  assert.deepEqual((await store.load(id)).document.choices.modifiers.map((m) => m.amount), [1])
})

test('cloud rows are kept as summaries, and listed again signed out', async (t) => {
  const kept = new Map()
  globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) }
  t.after(() => { delete globalThis.localStorage })
  await signedIn()
  let stop = startSummaries()
  const id = await fighter()
  setFolder(id, 'Vaults')
  await move(id, 'cloud')
  await tick()
  stop()
  const row = JSON.parse(kept.get('critcrafter-cloud-rows'))
  assert.equal(row.uid, 'ann')
  assert.deepEqual(Object.keys(row.rows[0]).sort(), ['ancestry', 'cls', 'edited', 'folder', 'heritage', 'id', 'level', 'name'])
  // A reload, signed out.
  useStore(store)
  Object.assign(lib, { chars: [], openTabs: [], openId: null, signedIn: false, ready: false })
  stop = startSummaries()
  await useCloud(null)
  await refresh()
  assert.deepEqual(lib.chars.map((c) => [c.name, c.cls, c.where, c.folder]), [['Brakka', 'Fighter', 'cloud', 'Vaults']])
  // Another account: they aren't theirs.
  await useCloud(characterStore(memoryDatabase(STORES)), 'bob')
  await tick()
  stop()
  assert.deepEqual([lib.chars, JSON.parse(kept.get('critcrafter-cloud-rows'))], [[], { uid: 'bob', rows: [] }])
})

test('signing out unticks the cloud rows that can no longer be selected (#848)', () => {
  const here = addEntry({ name: 'Here', cls: 'Fighter' })
  const there = addEntry({ name: 'There', cls: 'Wizard', where: 'cloud' })
  lib.signedIn = true
  lib.picked = [here.id, there.id]
  lib.signedIn = false
  assert.deepEqual(lib.picked, [here.id], 'the greyed cloud row is let go, so no disabled tick and no selection bar outlive the sign-out')
})

test('folders with the same name are one, and signed out its cloud characters stay put', async () => {
  const a = addEntry({ name: 'Here', folder: 'vaults' })
  const b = addEntry({ name: 'There', folder: 'Vaults', where: 'cloud' })
  lib.signedIn = false
  assert.deepEqual(folders.value, ['vaults'])
  lib.view.folder = 'vaults'
  assert.equal(listed.value.length, 2)
  lib.view.folder = '*'
  a.preset = 'new'
  renameFolder('vaults', 'Crypts')
  assert.deepEqual([a.folder, b.folder, folders.value], ['Crypts', 'Vaults', ['Crypts', 'Vaults']])
  assert.match(said.at(-1), /until you sign in/)
})

test('signed out, deleting a folder says up front that its cloud characters, and so the folder, stay (#1056)', () => {
  addEntry({ name: 'There', folder: 'Vaults', where: 'cloud' })
  lib.signedIn = false
  assert.equal(deleteFolderText('Vaults'), 'Cloud characters, and so the folder, stay until you sign in. No character is deleted.')
  addEntry({ name: 'Here', folder: 'vaults' })
  assert.equal(deleteFolderText('Vaults'), 'Its 1 browser character moves to No folder. Cloud characters, and so the folder, stay until you sign in. No character is deleted.')
  addEntry({ name: 'Also here', folder: 'Vaults' })
  assert.match(deleteFolderText('Vaults'), /^Its 2 browser characters move to No folder\. /)
  lib.signedIn = true
  assert.equal(deleteFolderText('Vaults'), 'Its 3 characters move to No folder. No character is deleted.')
  assert.equal(deleteFolderText('Empty'), 'It is empty.')
})

/* ---------- #839: clearing the Search box ---------- */
test('clearing the search empties it, and every character is listed, sorted and filtered again', (t) => {
  t.after(() => Object.assign(lib.view, { search: '', sort: 'edited', folder: '*', where: '*' }))
  addEntry({ name: 'Brakka', cls: 'Fighter' })
  addEntry({ name: 'Wisp', cls: 'Wizard' })
  addEntry({ name: 'Cora', cls: 'Cleric' })
  setSearch('wiz')
  assert.deepEqual(listed.value.map((c) => c.name), ['Wisp'])
  // Quasar's clearable sends null; the query goes back to '', so the list can't freeze on null.trim().
  setSearch(null)
  assert.equal(lib.view.search, '')
  assert.deepEqual(listed.value.map((c) => c.name).sort(), ['Brakka', 'Cora', 'Wisp'])
  // Sorting and the Saved filters act on the whole list again.
  lib.view.sort = 'cls'
  assert.deepEqual(listed.value.map((c) => c.cls), ['Cleric', 'Fighter', 'Wizard'])
  lib.view.where = 'cloud'
  assert.deepEqual(listed.value, [])
  lib.view.where = '*'
  assert.equal(listed.value.length, 3)
})

test('the search finds a character by class and level, as the Class column shows them (F-library-12)', (t) => {
  t.after(() => { lib.view.search = '' })
  addEntry({ name: 'Cora', cls: 'Cleric', level: 1 })
  addEntry({ name: 'Brakka', cls: 'Fighter', level: 3 })
  addEntry({ name: 'Nobody', level: 2 })
  const found = (q) => { setSearch(q); return listed.value.map((c) => c.name).sort() }
  assert.deepEqual(found('cleric 1'), ['Cora'])
  assert.deepEqual(found('level 1'), ['Cora'])
  // A character with no class yet reads "Level 2" in that column.
  assert.deepEqual(found('Level 2'), ['Nobody'])
  assert.deepEqual(found('fighter 3'), ['Brakka'])
  assert.deepEqual(found('cleric 3'), [])
})

test('a folder made by moving a character into it stays after the character leaves it (#841)', async (t) => {
  const kept = new Map()
  globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) }
  t.after(() => { delete globalThis.localStorage })
  const id = await fighter()
  // "Move to folder…", a new name under New folder, Create.
  setFolder(id, 'Vaults')
  assert.deepEqual(folders.value, ['Vaults'])
  assert.deepEqual(JSON.parse(kept.get('critcrafter-folders')), ['Vaults'], 'the folder is kept, as "New folder" keeps one')
  // The character leaves it, as "Move to folder" → No folder does.
  setFolder(id, '')
  assert.deepEqual(lib.chars.map((c) => c.folder), [''])
  assert.deepEqual(folders.value, ['Vaults'], 'the folder stays, empty')
  // A reload reads the kept folders again.
  Object.assign(lib, { chars: [], extraFolders: storedFolders() })
  assert.deepEqual(folders.value, ['Vaults'])
})

test('a folder made with New folder is kept once, and a character moving into it changes nothing (#841)', async (t) => {
  const kept = new Map()
  globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) }
  t.after(() => { delete globalThis.localStorage })
  assert.equal(createFolder('Vaults'), true)
  assert.equal(createFolder('vaults'), false, 'the same name, case ignored')
  const id = await fighter()
  setFolder(id, 'vaults')
  assert.deepEqual(JSON.parse(kept.get('critcrafter-folders')), ['Vaults'], 'not kept twice')
  setFolder(id, '')
  assert.deepEqual(folders.value, ['Vaults'])
})

test('the table shows All characters when the folder it was showing goes away (#841)', async () => {
  const a = addEntry({ name: 'Here', folder: 'Vaults' })
  lib.view.folder = 'Vaults'
  assert.deepEqual(listed.value.map((c) => c.name), ['Here'])
  lib.chars = lib.chars.filter((c) => c !== a) // another tab deleted it
  await tick()
  assert.deepEqual([lib.view.folder, listed.value.map((c) => c.name)], ['*', []])
})

test('a folder name typed while moving a character is trimmed, and spaces alone make no folder', async () => {
  const id = await fighter()
  setFolder(id, '   ')
  assert.deepEqual([lib.chars[0].folder, folders.value], ['', []])
  setFolder(id, '  Vaults  ')
  assert.deepEqual([lib.chars[0].folder, folders.value], ['Vaults', ['Vaults']])
})

test('a name that differs only in case joins the folder that is already there, under its spelling (#843)', async () => {
  const a = addEntry({ name: 'Here', folder: 'Arena' })
  const id = await fighter()
  // "Move to folder…", "ARENA" under New folder, Create.
  setFolder(id, 'ARENA')
  assert.equal(lib.chars.find((c) => c.id === id).folder, 'Arena', 'the spelling the folder already has')
  assert.deepEqual([a.folder, folders.value], ['Arena', ['Arena']], 'one folder, one spelling')
  // A name that is not there yet is kept as typed.
  setFolder(id, 'Pit')
  assert.equal(lib.chars.find((c) => c.id === id).folder, 'Pit')
  assert.deepEqual(folders.value, ['Arena', 'Pit'])
})

test('a new character made while a folder is selected is filed in that folder (F-library-02)', async (t) => {
  t.after(() => { lib.view.folder = '*' })
  createFolder('Vaults')
  lib.view.folder = 'Vaults'
  const id = await fighter()
  assert.deepEqual((await store.list()).map((e) => e.meta.folder), ['Vaults'])
  assert.deepEqual(listed.value.map((c) => c.id), [id])
})

test('deleting the folder a never-saved character was to go in leaves it in no folder', async (t) => {
  t.after(() => { lib.view.folder = '*' })
  createFolder('Vaults')
  lib.view.folder = 'Vaults'
  newOnScreen()
  deleteFolder('Vaults')
  await firstSave('browser', 'Brakka')
  assert.deepEqual((await store.list()).map((e) => e.meta.folder), [''])
  assert.deepEqual(folders.value, [])
})

/* ---------- #759: rules updates ---------- */
/** Put a stored character under another bundle stamp, as an older or newer editor would have left it. */
async function stamp(id, bundle, change = (d) => d) {
  const { document } = await store.load(id)
  await store.save({ document: change({ ...document, rules: { bundle }, computed: { ...document.computed, bundle } }) })
}

test('a character from older rules says what changed, stays so on its tab, and saving stores the upgrade', async () => {
  const id = await fighter()
  setAutosave(lib.chars[0], false)
  await stamp(id, '0-old', (d) => { d.computed.sheet.stats.hp.value -= 1; return d })
  shelve(); lib.openId = null; lib.openTabs = []
  nav.open(id)
  assert.equal(openSaved(await read(id)), true)
  hold(id); markChanged()
  assert.equal(lib.dirty, true)
  assert.deepEqual(state.upgrade.numbers.map((n) => n.key), ['hp'])
  newChar(); openedToy(); openPreset('new', ''); hold(lib.openId)
  assert.equal(state.upgrade, null)
  await show(id)
  assert.equal(state.upgrade.numbers.length, 1)
  assert.equal(await save(), true)
  assert.equal((await store.load(id)).document.rules.bundle, rules.bundle.value.bundle)
  await reopen(id)
  assert.equal(state.upgrade, null)
})

test('a read-only character from newer rules is never written', async () => {
  const id = await fighter()
  await stamp(id, '999-new')
  await reopen(id)
  const before = (await store.load(id)).document
  lib.locks[id] = 'readonly'
  setModifier('ac', 3, 'Armor Class', 'No')
  markChanged()
  assert.equal(lib.dirty, false)
  assert.equal(await save({ force: true }), false)
  assert.deepEqual((await store.load(id)).document, before)
  closeTab(id)
  assert.equal(lib.locks[id], undefined)
})

test('overwriting never puts older rules over a character newer ones have saved', async () => {
  const id = await fighter()
  nav.newerRules = (d) => d.rules.bundle === '999-new'
  await stamp(id, '999-new')
  setModifier('ac', 3, 'Armor Class', 'Charm'); lib.dirty = true
  assert.equal(await save({ force: true }), false)
  assert.equal((await store.load(id)).document.rules.bundle, '999-new')
  assert.match(said.at(-1), /newer rules/)
  nav.newerRules = () => false
})

test('a cloud save checks for an update, and never overwrites newer rules in the cloud', async () => {
  const cloud = withCloud()
  let checks = 0
  nav.checkRelease = () => { checks++ }
  nav.newerRules = (d) => d.rules.bundle === '999-new'
  newChar(); openedToy(); openPreset('new', ''); hold(lib.openId)
  await firstSave('cloud', 'Brakka')
  const id = lib.openId
  assert.ok(checks > 0)
  const { document } = await cloud.load(id)
  await cloud.save({ document: { ...document, rules: { bundle: '999-new' } } })
  checks = 0
  setModifier('ac', 3, 'Armor Class', 'Charm'); lib.dirty = true
  assert.equal(await save({ force: true }), false)
  assert.deepEqual([(await cloud.load(id)).document.rules.bundle, checks], ['999-new', 1])
  nav.checkRelease = () => {}
  nav.newerRules = () => false
})

// #846: the editor's dialogs close on Escape through their hide handler. Quasar's `persistent` swallows Escape
// (the dialog only shakes), so the unsaved-changes question keeps the guards it needs and nothing more.
test('Escape cancels the unsaved-changes question, as its Cancel button does', () => {
  const src = readFileSync(new URL('./LibDialogs.vue', import.meta.url), 'utf8')
  const roots = parse(src.slice(src.indexOf('<template>') + 10, src.lastIndexOf('</template>'))).children
  const inner = []
  const collect = (n) => { for (const c of n.children || []) if (c.type === 1) { inner.push(c); collect(c) } }
  const has = (n, name) => n.props.some((x) => x.type === 6 && x.name === name)
  const still = (n, name) => n.props.find((x) => x.type === 6 && x.name === name)?.value?.content
  const on = (n, arg) => n.props.find((p) => p.type === 7 && p.name === 'on' && p.arg?.content === arg)?.exp?.content
  const question = roots.find((n) => n.tag === 'q-dialog' && still(n, 'aria-label') === 'Unsaved changes')
  assert.ok(question, 'the unsaved-changes dialog is in LibDialogs.vue')
  collect(question)
  const cancel = inner.find((n) => n.tag === 'q-btn' && still(n, 'label') === 'Cancel')
  assert.ok(cancel, 'the question has a Cancel button')
  assert.ok(!has(question, 'persistent'), 'persistent swallows Escape: guard the backdrop and the route instead')
  assert.ok(has(question, 'no-backdrop-dismiss'), 'a stray backdrop click must not throw the question away')
  assert.equal(on(question, 'update:model-value'), on(cancel, 'click'), 'Escape hides the dialog, so it must take the Cancel path')
})

// #849: a character name has no length limit, and a table cell grows to its text: one 170-character name widened the table
// to ~1,880px inside its 1,150px card, so only the tick and the name showed. The name is shortened with an ellipsis, as a
// long folder name is, and the whole name is in a tooltip.
test('a long character name is shortened in the Library table, so the other columns stay in view', () => {
  const src = readFileSync(new URL('./LibraryPage.vue', import.meta.url), 'utf8')
  const roots = parse(src.slice(src.indexOf('<template>') + 10, src.lastIndexOf('</template>'))).children
  const inner = []
  const collect = (n) => { for (const c of n.children || []) if (c.type === 1) { inner.push(c); collect(c) } }
  roots.forEach(collect)
  const still = (n, name) => n.props.find((x) => x.type === 6 && x.name === name)?.value?.content
  const says = (n, exp) => n.children.some((c) => c.type === 5 && c.content.content.trim() === exp)
  const under = (n, x) => n === x || (n.children || []).some((c) => c.type === 1 && under(c, x))
  const name = inner.find((n) => n.tag === 'HitButton' && says(n, 'characterName(c)'))
  assert.ok(name, 'the name cell keeps its HitButton, the keyboard way into the row')
  const cell = inner.find((n) => n.tag === 'td' && under(n, name))
  assert.ok((still(name, 'class') || '').split(/\s+/).includes('ellipsis'), 'the name says it is shortened with an ellipsis')
  const cap = /max-width:\s*(\d+)px/.exec(still(name, 'style') || '')
  assert.ok(cap, 'a bounded width, or the cell grows to the whole name and takes the other columns with it')
  assert.ok(Number(cap[1]) <= 480, `the cap leaves the Class, Saved, Last edited and action columns in a 1,150px card (got ${cap[1]}px)`)
  const tip = cell.children.find((c) => c.type === 1 && c.tag === 'q-tooltip')
  assert.ok(tip && says(tip, 'characterName(c)'), 'the whole name is in a tooltip, which is where the shortened part is read')
  const conditional = tip.props.some((p) => p.type === 7 && p.name === 'if')
  assert.ok(conditional, 'only a name too long for the cell needs the tooltip')
})

// #851: with sixteen characters open the strip is 3,621px wide in a 1,920px window, and the whole strip scrolled sideways,
// so the + button and the account button sat past the right edge. Only the character tabs scroll now; the Library tab and
// the two controls beside them keep their place.
test('with many characters open, only the character tabs scroll in the tab strip', () => {
  const src = readFileSync(new URL('./TabStrip.vue', import.meta.url), 'utf8')
  const strip = parse(src.slice(src.indexOf('<template>') + 10, src.lastIndexOf('</template>'))).children.find((n) => n.tag === 'nav')
  assert.ok(strip, 'the strip is the "Open characters" nav')
  const kids = (n) => (n.children || []).filter((c) => c.type === 1)
  const under = (n, x) => n === x || kids(n).some((c) => under(c, x))
  const outer = (n, top) => n === top || kids(top).some((c) => under(c, n))
  const still = (n, name) => n.props.find((p) => p.type === 6 && p.name === name)?.value?.content
  const loop = (n) => n.props.find((p) => p.type === 7 && p.name === 'for')?.exp?.content
  const tabs = kids(strip).flatMap((c) => [c, ...kids(c)]).find((n) => (loop(n) || '').includes('lib.openTabs'))
  assert.ok(tabs, 'the open characters are a v-for over lib.openTabs')
  const region = kids(strip).find((n) => under(n, tabs))
  assert.ok(region, 'the tabs are inside the strip')
  assert.notEqual(region, tabs, 'the tabs need a region of their own to scroll in, or the whole strip scrolls and takes the controls with it')

  const style = src.slice(src.indexOf('<style'), src.lastIndexOf('</style>'))
  const rules = Object.fromEntries([...style.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, sel, decl]) => [sel.trim(), decl]))
  const body = (cls) => Object.entries(rules).filter(([sel]) => sel.split(',').some((s) => s.trim().split(/[\s>+~]/).includes(`.${cls}`))).map(([, d]) => d).join(';')
  const decl = (d, name) => d.split(';').map((s) => s.trim()).find((s) => s.startsWith(`${name}:`))?.slice(name.length + 1).trim()
  const sideways = (cls) => /auto|scroll/.test(decl(body(cls), 'overflow-x') || decl(body(cls), 'overflow') || '')
  const classes = (n) => (still(n, 'class') || '').split(/\s+/).filter(Boolean)
  assert.ok(classes(region).some(sideways), `the tabs' own region scrolls sideways (got "${still(region, 'class') || 'no class'}")`)
  assert.ok(classes(region).some((c) => decl(body(c), 'flex') || decl(body(c), 'min-width') === '0'), 'and shrinks to the window, so the controls beside it keep their room')
  for (const c of classes(strip)) assert.ok(!sideways(c), `.${c} must not scroll the whole strip sideways`)

  const find = (pred) => kids(strip).flatMap((c) => [c, ...kids(c)]).find(pred)
  const add = find((n) => n.tag === 'q-btn' && still(n, 'aria-label') === 'New character')
  const acct = find((n) => n.tag === 'AcctButton')
  assert.ok(add, 'the + button is in the strip')
  assert.ok(acct, 'the account button is in the strip')
  for (const [what, n] of [['+ button', add], ['account button', acct]]) {
    assert.ok(!under(region, n), `the ${what} sits outside the scrolling tabs, or it scrolls out of view`)
    assert.ok(outer(n, strip), `the ${what} stays in the strip`)
  }
})

// #852: the empty Library told a signed-in user their characters reach the cloud "once you sign in", which they already had.
// The words split on lib.signedIn, and only the signed-out half waits for a sign-in.
test('the empty Library does not ask a signed-in user to sign in', () => {
  const src = readFileSync(new URL('./EmptyState.vue', import.meta.url), 'utf8')
  const roots = parse(src.slice(src.indexOf('<template>') + 10, src.lastIndexOf('</template>'))).children
  const divs = []
  const collect = (n) => { for (const c of n.children || []) if (c.type === 1) { divs.push(c); collect(c) } }
  roots.forEach(collect)
  const when = (n, name) => n.props.find((p) => p.type === 7 && p.name === name)
  const text = (n) => (n.children || []).map((c) => (c.type === 2 ? c.content : c.type === 5 ? c.content.content : '')).join('')
  const saved = divs.filter((n) => /Characters are saved/.test(text(n)))
  const signedIn = saved.find((n) => when(n, 'if')?.exp?.content === 'lib.signedIn')
  const signedOut = saved.find((n) => when(n, 'else'))
  assert.ok(signedIn, 'the signed-in empty state says where its characters are saved')
  assert.ok(signedOut, 'and the signed-out one has its own words too')
  assert.doesNotMatch(text(signedIn), /once you sign in|sign in to/i, 'a signed-in user is not told to sign in')
  assert.match(text(signedIn), /cloud/i, 'cloud saving is still named for them')
  assert.match(text(signedOut), /once you sign in/i, 'signed out, the cloud waits for a sign-in')
  assert.match(text(signedOut), /cloud/i)
})

// #970: with Autosave off, hit points, conditions, rests and slot marks were still written as they happened (keepPlay keeps
// table state beside the character), and neither the Save menu nor the button's tooltip said so. A player who turned
// Autosave off to keep a session out of the saved character got it saved anyway, and the button still read "Saved".
// Table state is kept beside the character by design, so the setting says which changes it covers.
test('the Autosave setting says it covers the character, not the table state kept as it happens', () => {
  const src = readFileSync(new URL('./SaveButton.vue', import.meta.url), 'utf8')
  const roots = parse(src.slice(src.indexOf('<template>') + 10, src.lastIndexOf('</template>'))).children
  const inner = []
  const collect = (n) => { for (const c of n.children || []) if (c.type === 1) { inner.push(c); collect(c) } }
  roots.forEach(collect)
  const still = (n, name) => n.props.find((x) => x.type === 6 && x.name === name)?.value?.content
  const words = []
  const say = (n) => { for (const c of n.children || []) { if (c.type === 2) words.push(c.content.trim()); else if (c.type === 5) words.push(c.content.content.trim()); else if (c.type === 1) say(c) } }
  const toggle = inner.find((n) => still(n, 'role') === 'menuitemcheckbox')
  assert.ok(toggle, 'Autosave is the Save menu row with a checkbox role')
  say(toggle)
  assert.ok(words.includes('TABLE_STATE_KEPT'), `the Autosave row says what it covers (got "${words.join(' | ')}")`)
  assert.match(words.join(' '), /character only/i, 'Autosave covers the character')
  assert.match(TABLE_STATE_KEPT, /^table state \(HP, conditions, slots\) is kept as it happens$/, 'and the play kept beside it is named, not left to be guessed')
  assert.match(src, /Autosave is off; \$\{TABLE_STATE_KEPT\}/, 'the tooltip, where the button reads "Saved" and the player looks, says the same')
})

// #971: signing out with a cloud character's unsaved changes asks whether to save, and its Don't save throws them away.
// The question said only "Signing out closes it", so nothing told the user the changes were lost; closing a tab says
// "If you don't save, they are lost." The sign-out question says what its Don't save does in the same words.
test('the sign-out question says what Don\'t save does, as closing a tab does', () => {
  const src = readFileSync(new URL('../account/AcctDialogs.vue', import.meta.url), 'utf8')
  const roots = parse(src.slice(src.indexOf('<template>') + 10, src.lastIndexOf('</template>'))).children
  const inner = []
  const collect = (n) => { for (const c of n.children || []) if (c.type === 1) { inner.push(c); collect(c) } }
  const still = (n, name) => n.props.find((x) => x.type === 6 && x.name === name)?.value?.content
  const question = roots.find((n) => n.tag === 'q-dialog' && still(n, 'aria-label') === 'Sign out')
  assert.ok(question, 'the sign-out question is in AcctDialogs.vue')
  collect(question)
  const said = []
  const say = (n) => {
    for (const c of n.children || []) {
      if (c.type === 2) said.push(c.content.trim())
      else if (c.type === 5) said.push(c.content.content.replaceAll("\\'", "'"))
      else if (c.type === 1) say(c)
    }
  }
  say(question)
  const words = said.join(' ')
  assert.match(words, /changes that aren't in the cloud/i, "the question says the character's changes are not saved")
  assert.match(words, /if you don't save, they are lost/i, 'and, as when closing a tab, what its Don\'t save does to them')
  assert.match(words, /the import is lost/i, 'an unfinished import, which cannot be saved, still says it is lost')
  const bound = (n) => n.props.find((p) => p.type === 7 && p.name === 'bind' && p.arg?.content === 'label')?.exp?.content || ''
  assert.ok(inner.some((n) => n.tag === 'q-btn' && bound(n).replaceAll("\\'", "'").includes("Don't save")), 'the Don\'t save button the question explains is there')
})

// #972: a conflict is a save, but Save as copy stores a new character, and table state belongs beside the character it was
// played on: the copy opens at the new class's maximum hit points, with no conditions and no slot marks (the behaviour the
// test above keeps). The prompt read "Saving now replaces those changes", which says nothing of the session it drops.
test('the changed-elsewhere prompt says Save as copy starts fresh, without the table state', () => {
  const src = readFileSync(new URL('./LibDialogs.vue', import.meta.url), 'utf8')
  const roots = parse(src.slice(src.indexOf('<template>') + 10, src.lastIndexOf('</template>'))).children
  const still = (n, name) => n.props.find((x) => x.type === 6 && x.name === name)?.value?.content
  const question = roots.find((n) => n.tag === 'q-dialog' && still(n, 'aria-label') === 'Changed somewhere else')
  assert.ok(question, 'the changed-elsewhere question is in LibDialogs.vue')
  const said = []
  const say = (n) => {
    for (const c of n.children || []) {
      if (c.type === 2) said.push(c.content.trim())
      else if (c.type === 5) said.push(c.content.content.replaceAll("\\'", "'"))
      else if (c.type === 1) say(c)
    }
  }
  say(question)
  const words = said.join(' ')
  assert.match(words, /after you opened it here\. Saving now replaces those changes\./, 'what the save on offer replaces is unchanged')
  assert.match(words, /Save as copy instead keeps the character as it is here and starts fresh/, 'Save as copy drops the session, so the prompt says the copy starts fresh')
  assert.match(words, /table state \(HP, conditions, slots\)/, 'it names what is dropped, in the words the Autosave setting uses')
  assert.match(words, /full hit points, with no conditions or slot marks/, 'and the table it opens at, which is what the copy showed without a hint')
  const buttons = []
  const collect = (n) => { for (const c of n.children || []) if (c.type === 1) { if (still(c, 'label')) buttons.push(still(c, 'label')); collect(c) } }
  collect(question)
  assert.deepEqual(buttons, ['Cancel', 'Save as copy', 'Overwrite'], 'the three ways out are unchanged')
})

test('#1055: an unnamed character is "Unnamed character", numbered when there are several', async () => {
  newOnScreen()
  assert.equal(displayName('new'), 'Unnamed character')
  assert.equal(charName(), 'Unnamed character')
  newOnScreen()
  assert.deepEqual(lib.openTabs.map(displayName), ['Unnamed character 1', 'Unnamed character 2'])
  assert.equal(charName(), 'Unnamed character 2') // the sheet and the dialogs, as the tab
  lib.dirty = false
  closeTab('new-2')
  assert.equal(displayName('new'), 'Unnamed character')
})

test('#1055: a character keeps its number when it is first saved, and a name typed in the plan is its tab\'s', async () => {
  newOnScreen()
  newOnScreen()
  await show('new')
  await firstSave('browser', '')
  const saved = lib.openId
  assert.deepEqual([saved, 'new-2'].map(displayName), ['Unnamed character 1', 'Unnamed character 2'])
  await show('new-2')
  renameCharacter('Brakka')
  await show(saved)
  assert.deepEqual([saved, 'new-2'].map(displayName), ['Unnamed character', 'Brakka'])
  assert.equal(charName(), 'Unnamed character')
})
