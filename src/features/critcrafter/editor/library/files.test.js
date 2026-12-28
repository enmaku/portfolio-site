// CritCrafter files: exporting the last saved version and opening one, on the real rules and store; only IndexedDB is in memory.
import test, { before, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import Ajv2020 from 'ajv/dist/2020.js'
import addFormats from 'ajv-formats'
import { loadBundleFromDisk } from '../rules/bundleFromDisk.js'
import { rules } from '../rules/rules.js'
import { engine, openPreset, openSaved, writeSaved, documentSaved, setPick, setModifier, slotById, curHp } from '../store/index.js'
import { applyHp } from '../conditions/condActions.js'
import { characterStore, STORES } from '../storage/characterStore.js'
import { memoryDatabase } from '../storage/database.js'
import { lib, nav, useStore, newChar, firstSave, openedToy, hold, shelve } from './library.js'
import { savedFile, savedPathbuilder, openedFile } from './files.js'

const schema = JSON.parse(readFileSync(new URL('../../../../../public/critcrafter/schema/character/v1.json', import.meta.url), 'utf8'))
const ajv = new Ajv2020({ strict: false })
addFormats(ajv)
const valid = ajv.compile(schema)

let store
before(async () => {
  rules.bundle.value = await loadBundleFromDisk()
  nav.open = (id, o = {}) => { if (!o.keep) shelve(id); else hold(id); lib.openId = id; if (!lib.openTabs.includes(id)) lib.openTabs.push(id) }
  nav.write = writeSaved
  nav.saved = documentSaved
})
beforeEach(() => {
  store = characterStore(memoryDatabase(STORES))
  useStore(store)
  Object.assign(lib, { chars: [], extraFolders: [], openId: null, openTabs: [], drafts: {}, unsaved: [], picked: [], dirty: false, dlg: null, saveFailed: '' })
})
async function fighter() {
  newChar()
  openedToy(); openPreset('new', ''); hold(lib.openId)
  setPick(slotById('ancestry'), 'Human'); setPick(slotById('class'), 'Fighter'); setModifier('ac', 1, 'Armor Class', 'Charm')
  await firstSave('browser', 'Brakka / "the Bold"')
  return lib.openId
}
const numbers = () => Object.fromEntries(engine.value.rows.map((r) => [r.key, r.value]))

test('the export is the last saved version, without table state, and follows the schema', async () => {
  const id = await fighter()
  applyHp('self', 'damage', 4)
  lib.chars[0].autosave = false
  setModifier('ac', 3, 'Armor Class', 'Not saved')
  const file = await savedFile(id)
  assert.equal(file.name, 'Brakka the Bold.critcrafter.json')
  const document = JSON.parse(file.text)
  assert.deepEqual(document, (await store.load(id)).document)
  assert.ok(valid(document), JSON.stringify(valid.errors))
  assert.doesNotMatch(file.text, /"toy"|"table"|hpCur|folder|autosave|shareKey|Not saved/)
})

test('a character that was never saved has nothing to export', async () => {
  assert.equal(await savedFile('nobody'), null)
})

test('an exported file opens elsewhere with the same choices and numbers, and keeps extensions when saved', async () => {
  const id = await fighter()
  const sent = JSON.parse((await savedFile(id)).text)
  sent.extensions = { 'org.example': { favourite: ['sword'] } }
  const was = numbers()
  // Another computer.
  store = characterStore(memoryDatabase(STORES))
  useStore(store)
  Object.assign(lib, { chars: [], openId: null, openTabs: [] })
  openPreset('levelup', 'Someone else')

  const { document, problem } = openedFile(JSON.stringify(sent))
  assert.equal(problem, undefined)
  newChar(); openedToy(); openSaved({ document }); hold(lib.openId)
  assert.deepEqual(numbers(), was)
  assert.equal(curHp(), was.hp)
  await firstSave('browser', 'Brakka')
  const kept = (await store.load(lib.openId)).document
  assert.deepEqual(kept.choices, sent.choices)
  assert.deepEqual(kept.extensions, sent.extensions)
})

test('a damaged file, another file and a newer format each say what is wrong', async () => {
  await fighter()
  const good = (await savedFile(lib.openId)).text
  const broken = JSON.parse(good); delete broken.choices
  const damaged = /damaged/; const other = /isn't a CritCrafter/; const newer = /newer version of CritCrafter/
  for (const [text, message] of [
    [good.slice(0, 200), damaged], [JSON.stringify(broken), damaged],
    ['not json at all', other], ['{"name":"package","version":"1.0.0"}', other], ['[1,2]', other], ['null', other],
    [JSON.stringify({ ...JSON.parse(good), schemaVersion: 2 }), newer], ['{"format":"critcrafter-backup","schemaVersion":99}', newer],
  ]) assert.match(openedFile(text).problem, message, text.slice(0, 80))
})

test('the files other importers read are passed on', () => {
  assert.equal(openedFile('{"success":true,"build":{"name":"Sorrel"}}').json.build.name, 'Sorrel')
  assert.equal(openedFile('{"format":"critcrafter-backup","schemaVersion":1}').json.format, 'critcrafter-backup')
})

test('the Pathbuilder file is of the last saved version too, with what it loses', async () => {
  const id = await fighter()
  applyHp('self', 'damage', 4)
  lib.chars[0].autosave = false
  setModifier('ac', 3, 'Armor Class', 'Not saved')
  const file = await savedPathbuilder(id, rules.bundle.value)
  assert.equal(file.name, 'Brakka the Bold.pathbuilder.json')
  const { success, build } = JSON.parse(file.text)
  assert.deepEqual([success, build.class, build.mods.Unarmored], [true, 'Fighter', { 'Untyped Bonus': 1 }])
  assert.deepEqual(file.losses, [])
  assert.equal(await savedPathbuilder('new-9', rules.bundle.value), null)
})
