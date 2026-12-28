// #758: backing up the whole library and restoring it, through the Library on the real stores (in memory).
import test, { beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { reactive, markRaw } from 'vue'
import { openSession } from '../../engine/index.js'
import { loadBundleFromDisk } from '../rules/bundleFromDisk.js'
import { characterStore, STORES, StorageError } from '../storage/characterStore.js'
import { memoryDatabase } from '../storage/database.js'
import { lib, useStore, useCloud } from './library.js'
import { backupFile, planRestore, restore, restores, newFolders, additionsText, fileText, backUpPrompt } from './backup.js'

const bundle = await loadBundleFromDisk()
const NOW = '2026-10-01T10:00:00.000Z'
function character(name, { id = crypto.randomUUID(), level = 1, now = NOW } = {}) {
  const document = openSession({ bundle }).write({ id, now })
  return { ...document, meta: { ...document.meta, name }, choices: { ...document.choices, level } }
}
const memory = () => characterStore(memoryDatabase(STORES))
let browser, cloud
async function start({ signedIn = true } = {}) {
  lib.signedIn = signedIn
  await useCloud(signedIn ? cloud : null, signedIn ? 'me' : null)
}
beforeEach(() => {
  browser = memory(); cloud = memory()
  useStore(browser)
  Object.assign(lib, { chars: [], extraFolders: [], openId: null, openTabs: [], drafts: {}, unsaved: [], picked: [], dirty: false, signedIn: false })
})
const keep = (store, document, meta = {}, table) => store.save({ document, meta, table })
const backedUp = async () => JSON.parse((await backupFile()).text)
const fileOf = (...documents) => ({ format: 'critcrafter-backup', schemaVersion: 1, made: NOW, folders: [], characters: documents.map((d) => ({ folder: '', character: d })) })
const states = (plan) => plan.rows.map((r) => [r.name, r.state])

test('a backup holds every character, stored complete, and every folder, and nothing else', async () => {
  const brakka = character('Brakka'); const pip = character('Pip')
  await keep(browser, brakka, { folder: 'Table', autosave: false, pathbuilderId: '204815' }, { play: { note: 'at the table' } })
  await keep(cloud, pip, { shareKey: 'f'.repeat(40) })
  await start()
  lib.extraFolders = ['Empty']
  lib.chars.push({ id: 'x', folder: 'Table', where: 'browser', preset: 'new' })
  const made = await backupFile()
  assert.match(made.name, /^CritCrafter backup \d{4}-\d\d-\d\d\.json$/)
  assert.equal(made.count, 2)
  const file = JSON.parse(made.text)
  assert.deepEqual(Object.keys(file).sort(), ['characters', 'folders', 'format', 'made', 'schemaVersion'])
  assert.equal(file.format, 'critcrafter-backup')
  assert.equal(file.schemaVersion, 1)
  assert.ok(Date.parse(file.made))
  assert.deepEqual(file.folders, ['Empty', 'Table'])
  assert.deepEqual(file.characters.sort((a, b) => a.character.meta.name.localeCompare(b.character.meta.name)), [{ folder: 'Table', character: brakka }, { folder: '', character: pip }])
  for (const secret of ['204815', 'f'.repeat(40), 'at the table', 'autosave']) assert.ok(!made.text.includes(secret), secret)
})

test('signed out, only the characters of this browser are in it', async () => {
  await keep(browser, character('Brakka')); await keep(cloud, character('Pip'))
  await start({ signedIn: false })
  assert.deepEqual((await backedUp()).characters.map((c) => c.character.meta.name), ['Brakka'])
})

test('a character that cannot be read stops the backup', async () => {
  await keep(browser, character('Brakka'))
  cloud.list = async () => { throw new StorageError('cloud') }
  await start()
  await assert.rejects(backupFile(), { code: 'cloud' })
})

test('restoring into an empty library brings back characters and folders as they were', async () => {
  const brakka = character('Brakka')
  await keep(browser, brakka, { folder: 'Table' })
  await start({ signedIn: false })
  lib.extraFolders = ['Empty']
  const file = await backedUp()
  browser = memory(); useStore(browser); Object.assign(lib, { chars: [], extraFolders: [] })
  const plan = await planRestore(file)
  assert.deepEqual(states(plan), [['Brakka', 'new']])
  assert.deepEqual(await browser.list(), [])
  assert.deepEqual(await restore(plan), { done: 1, replaced: [] })
  const stored = await browser.load(brakka.id)
  assert.deepEqual(stored.document, brakka)
  assert.equal(stored.entry.meta.folder, 'Table')
  assert.equal(stored.table, null)
  assert.deepEqual(lib.chars.map((c) => [c.name, c.folder, c.where]), [['Brakka', 'Table', 'browser']])
  assert.ok(lib.extraFolders.includes('Empty'))
  assert.deepEqual(plan.rows, [])
})

test('identical characters are skipped, and a clash is settled as the user picks, never replacing anything else', async () => {
  const same = character('Same'); const kept = character('Kept'); const theirs = character('Theirs'); const both = character('Both'); const other = character('Other')
  await start({ signedIn: false })
  await keep(browser, { ...same, meta: { ...same.meta, updatedAt: '2026-10-09T10:00:00.000Z' } })
  for (const d of [kept, theirs, both]) await keep(browser, { ...d, choices: { ...d.choices, level: 5 } }, { folder: 'Mine' }, { play: { hp: 1 } })
  await keep(browser, other)
  const plan = await planRestore(fileOf(same, kept, theirs, both))
  assert.deepEqual(states(plan), [['Same', 'same'], ['Kept', 'clash'], ['Theirs', 'clash'], ['Both', 'clash']])
  assert.deepEqual(plan.rows.slice(1).map((r) => r.pick), ['both', 'both', 'both'])
  plan.rows[1].pick = 'mine'; plan.rows[2].pick = 'theirs'
  assert.deepEqual(await restore(plan), { done: 2, replaced: [theirs.id] })
  const level = async (id) => (await browser.load(id)).document.choices.level
  assert.deepEqual([await level(same.id), await level(kept.id), await level(theirs.id), await level(both.id), await level(other.id)], [1, 5, 1, 5, 1])
  const replaced = await browser.load(theirs.id)
  assert.equal(replaced.entry.meta.folder, 'Mine')
  assert.deepEqual(replaced.table, { play: { hp: 1 } })
  const copy = (await browser.list()).find((e) => e.summary.name === 'Both (2)')
  assert.equal(copy.summary.level, 1)
  assert.equal((await browser.list()).length, 6)
})

test('characters that cannot be read are listed with the reason, and the rest are restored', async () => {
  await start({ signedIn: false })
  const good = character('Good'); const newer = { ...character('Newer'), schemaVersion: 2 }; const broken = { ...character('Broken'), choices: null }
  const plan = await planRestore(fileOf(good, newer, broken, { hello: 1 }, null, good))
  assert.deepEqual(states(plan), [['Good', 'new'], ['Newer', 'bad'], ['Broken', 'bad'], ['Character 4', 'bad'], ['Character 5', 'bad'], ['Good', 'bad']])
  assert.deepEqual(plan.rows.slice(1).map((r) => r.why.match(/newer version|damaged|isn't a CritCrafter|twice/)?.[0]), ['newer version', 'damaged', "isn't a CritCrafter", "isn't a CritCrafter", 'twice'])
  assert.equal((await restore(plan)).done, 1)
  assert.equal((await planRestore({ format: 'critcrafter-backup', schemaVersion: 1 })).problem, "That file is damaged, so it can't be opened.")
})

test('new ones can go to the cloud, and one that cannot be stored stays listed with the reason', async () => {
  await start()
  const a = character('A'); const b = character('B')
  const save = cloud.save
  cloud.save = async (what, o) => { if (what.document.meta.name === 'B') throw new StorageError('limit'); return save(what, o) }
  const plan = await planRestore(fileOf(a, b))
  plan.where = 'cloud'
  assert.equal((await restore(plan)).done, 1)
  assert.deepEqual((await cloud.list()).map((e) => e.id), [a.id])
  assert.deepEqual(await browser.list(), [])
  assert.deepEqual(states(plan), [['B', 'new']])
  assert.match(plan.rows[0].why, /100 characters/)
})

test('signed out, one that is in the cloud cannot be compared, so it is left alone unless both are kept', async () => {
  const pip = character('Pip')
  await start({ signedIn: false })
  lib.chars.push({ id: pip.id, name: 'Pip', where: 'cloud', folder: '', edited: 0 })
  const plan = await planRestore(fileOf(pip))
  assert.deepEqual(plan.rows.map((r) => [r.state, r.pick, r.unread]), [['clash', 'mine', true]])
  assert.equal((await restore(plan)).done, 0)
  assert.deepEqual(await browser.list(), [])
})

// #947: right after signing in, the cloud's list can fail while the rows it holds are already listed here. Its rows then looked
// unreadable, so an unchanged cloud character showed as different from itself. The cloud is read again, character by character.
test('a cloud whose list fails still compares its characters, one at a time', async () => {
  const cloudy = character('Cloudy sharing')
  await keep(cloud, cloudy)
  await start()
  lib.chars.push({ id: cloudy.id, name: 'Cloudy sharing', where: 'cloud', folder: '', edited: 0 })
  const list = cloud.list
  let asked = 0
  cloud.list = async () => { asked++; throw new StorageError('cloud') }
  const plan = await planRestore(fileOf(cloudy))
  assert.deepEqual(states(plan), [['Cloudy sharing', 'same']])
  assert.deepEqual(plan.rows.filter(restores), [])
  cloud.list = list
  assert.equal(asked, 1)
})

// #947: the same failure, with a cloud copy that has moved on: it is a real clash, not one that can't be compared.
test('a cloud list that fails still finds a cloud character that differs, and says when yours was saved', async () => {
  const early = character('Cloudy sharing')
  const later = { ...early, choices: { ...early.choices, level: 4 }, meta: { ...early.meta, updatedAt: '2026-10-09T10:00:00.000Z' } }
  await keep(cloud, later)
  await start()
  const list = cloud.list
  cloud.list = async () => { throw new StorageError('cloud') }
  const plan = await planRestore(fileOf(early))
  assert.deepEqual(plan.rows.map((r) => [r.state, r.pick, !!r.unread, r.where]), [['clash', 'both', false, 'cloud']])
  assert.equal(plan.rows[0].mine, Date.parse(later.meta.updatedAt))
  cloud.list = list
})

// The dialog holds the plan in reactive state; neither IndexedDB nor the engine can clone a proxy.
test('a plan held in reactive state can be restored, and read again', async () => {
  await start({ signedIn: false })
  const save = browser.save
  browser.save = async (what, o) => save(structuredClone(what), o)
  const json = fileOf(character('Brakka'))
  const held = reactive({ ...(await planRestore(json)), json: markRaw(json) })
  assert.deepEqual(states(await planRestore(held.json)), [['Brakka', 'new']])
  assert.equal((await restore(held)).done, 1)
})

// #945: a backup can hold folders and no characters, and restoring it adds the folders only.
test('a backup of folders alone adds them, and is described by its folders, not as 0 characters', async () => {
  await start({ signedIn: false })
  const plan = await planRestore({ format: 'critcrafter-backup', schemaVersion: 1, made: NOW, folders: ['New Folder From Backup'], characters: [] })
  assert.equal(plan.total, 0)
  assert.deepEqual(newFolders(plan), ['New Folder From Backup'])
  assert.equal(fileText(plan), '1 folder')
  assert.deepEqual(await restore(plan), { done: 0, replaced: [] })
  assert.deepEqual(lib.extraFolders, ['New Folder From Backup'])
})

test('a backup of characters still reads as characters, and one with nothing to add says so', async () => {
  await start({ signedIn: false })
  assert.equal(fileText(await planRestore(fileOf(character('Brakka'), character('Pip')))), '2 characters')
  assert.equal(additionsText(0, 1), '1 folder')
  assert.equal(additionsText(2, 1), '2 characters and 1 folder')
  assert.equal(additionsText(0, 0), '')
  const nothing = await planRestore({ format: 'critcrafter-backup', schemaVersion: 1, made: NOW, folders: [], characters: [] })
  assert.equal(fileText(nothing), 'Nothing to restore')
})

// #946: signed out with nothing in this browser, Back up all says so rather than offering a backup of 0 characters.
test('the signed-out backup prompt with nothing in this browser never counts 0 saved in it', () => {
  const none = backUpPrompt(0, 2)
  assert.equal(none.canBackUp, false)
  assert.doesNotMatch(none.title, /0/)
  assert.doesNotMatch(none.body, /0 saved in this browser|the 0 in the cloud/)
  assert.match(none.body, /nothing saved in this browser to back up/)
  assert.match(none.body, /the 2 in the cloud/)
})

test('with characters in this browser the signed-out backup prompt still counts what it holds and what would be missing', () => {
  const some = backUpPrompt(2, 1)
  assert.equal(some.canBackUp, true)
  assert.equal(some.title, 'Back up without your cloud characters?')
  assert.equal(some.body, "You're signed out, so the backup can only hold the 2 saved in this browser. 1 in the cloud would be missing.")
  const one = backUpPrompt(1, 1)
  assert.equal(one.body, "You're signed out, so the backup can only hold the 1 saved in this browser. 1 in the cloud would be missing.")
})
