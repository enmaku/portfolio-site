/**
 * Characters kept in this browser: saved, listed, reopened. In a real IndexedDB, which the unit tests have only in memory.
 * Nobody signs in. Run with `npm run test:critcrafter-editor`.
 */
import test, { after, before, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { launchBrowser, servers } from './harness.mjs'

const EDIT = '/projects/critcrafter/edit'
const ONE = /\/edit\/[0-9a-f-]{36}$/

let APP, browser, context, page, errors
before(async () => { ({ APP } = await servers()); browser = await launchBrowser() })
after(() => browser?.close())
beforeEach(async () => {
  context = await browser.newContext({ viewport: { width: 1500, height: 950 } })
  errors = []
  page = await newPage()
  await page.goto(APP + EDIT)
})
afterEach(async () => { await context.close(); assert.deepEqual(errors, []) })
async function newPage() {
  const p = await context.newPage()
  p.setDefaultTimeout(20000)
  p.on('pageerror', (e) => errors.push(String(e)))
  return p
}

const button = (p, name) => p.getByRole('button', { name, exact: typeof name === 'string' }).first()
const row = (p, name) => p.locator('tr[data-row]', { hasText: name })
/** What the sheet says, once it is there. */
const sheet = async (p) => { await button(p, /Armor class/i).waitFor(); return (await p.locator('.ep-hero').first().innerText()).replace(/\s+/g, ' ') }
async function create(name) {
  await button(page, 'New character').click()
  await sheet(page)
  await page.keyboard.press('Control+s')
  await page.getByRole('dialog').getByLabel('Name').fill(name)
  await page.getByRole('button', { name: /Save in this browser/ }).click()
  await page.waitForURL(ONE)
  await page.getByRole('dialog').waitFor({ state: 'detached' })
}
/** Take damage: a change that shows on the sheet, and that Autosave keeps. */
async function damage(p, n) {
  await button(p, /Hit points/i).click()
  await p.getByRole('dialog').getByText('Hit points').first().waitFor()
  await p.keyboard.type(String(n)); await p.keyboard.press('Enter')
  await p.getByRole('dialog').waitFor({ state: 'detached' })
}
async function pickClass(p, name) {
  await button(p, /^Class/).click()
  await p.getByRole('dialog').getByRole('option', { name: new RegExp(`^${name}`) }).first().click()
  await p.getByRole('dialog').getByRole('button', { name: 'Accept' }).click()
  await p.getByRole('dialog').waitFor({ state: 'detached' })
}
const stored = (p) => p.evaluate(() => new Promise((resolve, reject) => {
  const opening = indexedDB.open('critcrafter-characters', 1)
  opening.onerror = () => reject(opening.error)
  opening.onsuccess = () => { const r = opening.result.transaction('documents').objectStore('documents').getAll(); r.onsuccess = () => { opening.result.close(); resolve(r.result) } }
}))
const settledSave = (p) => p.getByRole('button', { name: /^Save\. Autosave is on\. Saved/ }).waitFor()

/** Player Core, Fighter at level 1 with no boosts: expert Perception, Fortitude and Reflex (+5); trained Will (+3) and unarmored defense (AC 13). */
async function assertNumbers() {
  for (const [stat, value] of [['Armor class', '13'], ['Perception', '+5'], ['Fortitude', '+5'], ['Reflex', '+5'], ['Will', '+3']])
    assert.match(await button(page, new RegExp(stat, 'i')).innerText(), new RegExp(`${value.replace('+', '\\+')}(?!\\d)`), stat)
}

test('a character is saved under a name and reopens the same, from its own address and from the Library', async () => {
  await page.getByText('No characters yet').waitFor()
  await create('Brakka')
  await pickClass(page, 'Fighter')
  await damage(page, 4)
  await settledSave(page)
  const was = await sheet(page)
  assert.match(was, / 6 \/ 10/)
  await assertNumbers()
  const [document] = await stored(page)
  assert.deepEqual([document.format, document.meta.name, page.url().endsWith(document.id)], ['critcrafter-character', 'Brakka', true])

  await page.reload()
  assert.equal(await sheet(page), was)
  await assertNumbers()
  assert.match(page.url(), ONE)
  await button(page, 'Library').click()
  await row(page, 'Brakka').getByText('Fighter 1').waitFor()
  await page.reload()
  await row(page, 'Brakka').click()
  assert.equal(await sheet(page), was)
  assert.equal((await stored(page))[0].computed.choicesHash, document.computed.choicesHash)
})

test('play is kept beside the document as it happens, and a rest says what it changed', async () => {
  await create('Brakka')
  await pickClass(page, 'Fighter')
  await settledSave(page)
  await button(page, /^Save\. Autosave is on/).waitFor()
  const [{ meta }] = await stored(page)
  await damage(page, 7)
  await button(page, '8 h').click()
  await page.getByText('8 h: +1 HP').waitFor()
  await page.keyboard.press('Control+z')
  await damage(page, 1)
  const was = await sheet(page)
  assert.match(was, / 2 \/ 10/)
  await page.reload()
  assert.equal(await sheet(page), was)
  assert.equal((await stored(page))[0].meta.updatedAt, meta.updatedAt)
})

test('two tabs: the second one to save is asked first', async () => {
  await create('Brakka')
  await settledSave(page)
  const other = await newPage()
  await other.goto(page.url())
  await sheet(other)
  await page.evaluate(() => new Promise((resolve) => {
    // Another tab's save: the same entry under another revision.
    const opening = indexedDB.open('critcrafter-characters', 1)
    opening.onsuccess = () => {
      const tx = opening.result.transaction('entries', 'readwrite'); const s = tx.objectStore('entries')
      s.getAll().onsuccess = (e) => { const [x] = e.target.result; s.put({ ...x, revision: 'other' }, x.id) }
      tx.oncomplete = () => { opening.result.close(); resolve() }
    }
  }))
  await other.keyboard.press('Control+s')
  await other.getByText('“Brakka” changed somewhere else').waitFor()
  await button(other, 'Overwrite').click()
  await settledSave(other)
})

test('an address of a character that is not here leads to the Library', async () => {
  await page.goto(`${APP}${EDIT}/0c3f9a71-3b84-4c0e-b1f5-0e8a7c3d2b44`)
  await page.getByText('No characters yet').waitFor()
  assert.equal(new URL(page.url()).pathname, EDIT)
})

test('a deleted character is gone after a reload', async () => {
  await create('Brakka')
  await button(page, 'Library').click()
  await button(page, 'Delete Brakka').click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click()
  await page.getByText('No characters yet').waitFor()
  await page.reload()
  await page.getByText('No characters yet').waitFor()
  assert.deepEqual(await stored(page), [])
})

test('a never-saved character stays in its tab: nothing done to it closes at once, an edit asks (#844)', async () => {
  await button(page, 'New character').click()
  await sheet(page)
  assert.equal(await page.locator('.lp-dot').count(), 0, 'nothing done to it yet, so no unsaved-changes dot')
  await page.goBack()
  await page.getByText('No characters yet').waitFor()
  await button(page, 'Close Unnamed character').click()
  await page.getByText('No characters yet').waitFor()
  assert.equal(await page.getByRole('button', { name: /^Close/ }).count(), 0)
  // An edit gives it something to lose.
  await button(page, 'New character').click()
  await sheet(page)
  await pickClass(page, 'Fighter')
  await page.goBack()
  await button(page, 'Close Unnamed character').click()
  await page.getByText('Save changes to “Unnamed character”?').waitFor()
  await button(page, 'Cancel').click()
  assert.match(page.url(), /\/edit\/new$/)
  await button(page, 'Close Unnamed character').click()
  await button(page, "Don't save").click()
  await page.getByText('No characters yet').waitFor()
  assert.equal(await page.getByRole('button', { name: /^Close/ }).count(), 0)
})

test('two new characters are told apart, in the tabs, on the sheet and in the dialog (#1055)', async () => {
  await button(page, 'New character').click()
  await sheet(page)
  await button(page, 'New character').click() // the + beside the first tab
  await button(page, 'Close Unnamed character 2').waitFor()
  assert.match(await page.locator('.q-toolbar__title').innerText(), /^Unnamed character 2 /)
  await pickClass(page, 'Fighter')
  await button(page, 'Close Unnamed character 2').click()
  await page.getByText('Save changes to “Unnamed character 2”?').waitFor()
  await button(page, "Don't save").click()
  await button(page, 'Close Unnamed character').click()
  await page.getByText('No characters yet').waitFor()
})

test('each tab keeps its undo while another is on screen, and after a save', async () => {
  await create('Brakka')
  await pickClass(page, 'Fighter')
  await settledSave(page)
  const brakka = page.url()
  await create('Pip')
  await pickClass(page, 'Fighter')
  await damage(page, 4)
  await settledSave(page)
  const pip = await sheet(page)
  await button(page, /^Brakka$/).click()
  await page.waitForURL(brakka)
  await sheet(page)
  await page.keyboard.press('Control+z')
  await settledSave(page)
  assert.doesNotMatch(await sheet(page), /Fighter/)
  await button(page, /^Pip$/).click()
  assert.equal(await sheet(page), pip)
  await page.keyboard.press('Control+z')
  await settledSave(page)
  assert.notEqual(await sheet(page), pip)
})

test('ticked characters are duplicated, filed and deleted together', async () => {
  await create('Brakka')
  await create('Pip')
  await button(page, 'Library').click()
  await page.getByRole('checkbox', { name: 'Select all' }).click()
  await button(page, 'Duplicate').click()
  await row(page, 'Pip (copy)').waitFor()
  await page.getByRole('checkbox', { name: 'Select all' }).click()
  await page.getByText('4 selected').waitFor()
  await button(page, 'Move to folder').click()
  await page.getByRole('dialog').getByLabel('New folder').fill('Vaults')
  await page.getByRole('dialog').getByRole('button', { name: 'Create' }).click()
  await button(page, /^Vaults, 4/).waitFor()
  await button(page, /^Delete$/).click()
  await page.getByRole('dialog').getByText('Delete 4 characters?').waitFor()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click()
  await page.getByText('No characters yet').waitFor()
  assert.deepEqual(await stored(page), [])
})

test('a new character made while a folder is selected is filed in that folder (F-library-02)', async () => {
  await create('Brakka')
  await button(page, 'Library').click()
  await button(page, 'New folder').click()
  await page.getByRole('dialog').getByLabel('Folder name').fill('Vaults')
  await page.getByRole('dialog').getByRole('button', { name: 'Create' }).click()
  await button(page, /^Vaults, 0/).click()
  // The sweep's steps: the folder selected, "New character", save it here, back to the Library.
  await create('Pip')
  await button(page, 'Library').click()
  await button(page, /^Vaults, 1/).waitFor()
  await row(page, 'Pip').waitFor()
  assert.equal(await row(page, 'Brakka').count(), 0)
})

const tables = (p) => p.evaluate(() => new Promise((resolve, reject) => {
  const opening = indexedDB.open('critcrafter-characters', 1)
  opening.onerror = () => reject(opening.error)
  opening.onsuccess = () => {
    const s = opening.result.transaction('tables').objectStore('tables'); const keys = s.getAllKeys()
    keys.onsuccess = () => { const all = s.getAll(); all.onsuccess = () => { opening.result.close(); resolve(Object.fromEntries(keys.result.map((k, i) => [k, all.result[i]]))) } }
  }
}))
/** Whether closing the page now would ask first. */
const leaveAsks = (p) => p.evaluate(() => !window.dispatchEvent(new Event('beforeunload', { cancelable: true })))
async function saveMenu(p, item) {
  await p.getByRole('button', { name: 'Save options' }).click()
  await p.getByRole(item === 'Autosave' ? 'menuitemcheckbox' : 'menuitem', { name: new RegExp(`^${item}`) }).click()
}

test('Autosave waits for the first save, can be switched off, and closing with unsaved changes asks', async () => {
  await button(page, 'New character').click()
  await sheet(page)
  await pickClass(page, 'Fighter')
  await button(page, /^Save\. Not saved yet/).waitFor()
  assert.deepEqual(await stored(page), [])
  assert.equal(await leaveAsks(page), true)
  await page.keyboard.press('Control+s')
  await page.getByRole('dialog').getByLabel('Name').fill('Brakka')
  await page.getByRole('button', { name: /Save in this browser/ }).click()
  await settledSave(page)
  assert.equal(await leaveAsks(page), false)
  await saveMenu(page, 'Autosave')
  await page.keyboard.press('Escape')
  await button(page, /^Save\. Saved in this browser\. Autosave is off/).waitFor()
  await pickClass(page, 'Wizard')
  await button(page, /^Save\. Unsaved changes \(Autosave is off\)/).waitFor()
  assert.equal(await leaveAsks(page), true)
  await button(page, 'Close Brakka').click()
  await page.getByText('Save changes to “Brakka”?').waitFor()
  await button(page, 'Cancel').click()
  await button(page, 'Library').click()
  await page.getByText(/deleted if you clear this browser's site data/).waitFor()
})

test('a copy, duplicated or saved over a conflict, has none of the table state', async () => {
  await create('Brakka')
  await pickClass(page, 'Fighter')
  await damage(page, 4)
  await settledSave(page)
  await button(page, 'Library').click()
  await button(page, 'Brakka: more actions').click()
  await page.getByRole('menuitem', { name: 'Duplicate' }).click()
  await row(page, 'Brakka (copy)').click()
  assert.match(await sheet(page), / 10 \/ 10/)
  await button(page, /^Brakka$/).click()
  assert.match(await sheet(page), / 6 \/ 10/)
  await page.evaluate(() => new Promise((resolve) => {
    const opening = indexedDB.open('critcrafter-characters', 1)
    opening.onsuccess = () => {
      const tx = opening.result.transaction('entries', 'readwrite'); const s = tx.objectStore('entries')
      s.getAll().onsuccess = (e) => { for (const x of e.target.result) s.put({ ...x, revision: 'other' }, x.id) }
      tx.oncomplete = () => { opening.result.close(); resolve() }
    }
  }))
  const original = page.url()
  await page.keyboard.press('Control+s')
  await page.getByText('“Brakka” changed somewhere else').waitFor()
  await button(page, 'Save as copy').click()
  await page.waitForURL((url) => ONE.test(url.pathname) && url.href !== original)
  await settledSave(page)
  assert.match(await sheet(page), / 10 \/ 10/)
  const id = page.url().split('/').pop()
  assert.equal((await tables(page))[id].play, undefined)
})
