/**
 * Characters kept in the cloud, from one browser to another, against the Auth and Firestore emulators with the repo's
 * firestore.rules. Never touches production Firebase. Run with `npm run test:critcrafter-editor`.
 */
import test, { after, before, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { launchBrowser, PROJECT, servers } from './harness.mjs'

const EDIT = '/projects/critcrafter/edit'
const ONE = /\/edit\/[0-9a-f-]{36}$/
const EMAIL = 'robin@example.com'
const PW = 'correct horse battery'

let APP, AUTH, FIRESTORE, browser, contexts, errors
before(async () => { ({ APP, AUTH, FIRESTORE } = await servers()); browser = await launchBrowser() })
after(() => browser?.close())
beforeEach(async () => {
  await fetch(`${AUTH}/emulator/v1/projects/${PROJECT}/accounts`, { method: 'DELETE' })
  await fetch(`${FIRESTORE}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' })
  await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts`, {
    method: 'POST', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ email: EMAIL, password: PW, emailVerified: true }),
  })
  contexts = []
  errors = []
})
afterEach(async () => { for (const c of contexts) await c.close(); assert.deepEqual(errors, []) })

/** A browser of its own, as another computer is: nothing of the others' is in it. */
async function computer() {
  const context = await browser.newContext({ viewport: { width: 1500, height: 950 } })
  contexts.push(context)
  const page = await context.newPage()
  page.setDefaultTimeout(20000)
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(APP + EDIT)
  return page
}
const button = (p, name) => p.getByRole('button', { name, exact: typeof name === 'string' }).first()
const row = (p, name) => p.locator('tr[data-row]', { hasText: name })
const sheet = async (p) => { await button(p, /Armor class/i).waitFor(); return (await p.locator('.ep-hero').first().innerText()).replace(/\s+/g, ' ') }
const settled = (p) => p.getByRole('button', { name: /^Save\. Autosave is on\. Saved to the cloud/ }).waitFor()
async function signIn(p) {
  await button(p, 'Sign in').click()
  const dialog = p.getByRole('dialog').last()
  await dialog.getByLabel('Email').fill(EMAIL)
  await dialog.getByLabel('Password', { exact: true }).fill(PW)
  await dialog.locator('button[type=submit]', { hasText: 'Sign in' }).click()
  await p.getByRole('button', { name: 'Account', exact: true }).waitFor()
}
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
/** What the emulator holds under the account, read past the rules. */
async function documents(path) {
  const [user] = (await (await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts:query`, { method: 'POST', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: '{}' })).json()).userInfo
  const res = await fetch(`${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/critcrafterOwners/${user.localId}/${path}`, { headers: { Authorization: 'Bearer owner' } })
  return (await res.json()).documents ?? []
}

test('a character saved to the cloud autosaves, and opens on another computer with its folder and table state', async () => {
  const first = await computer()
  await signIn(first)
  await button(first, 'New character').click()
  await sheet(first)
  await first.keyboard.press('Control+s')
  await first.getByRole('dialog').getByLabel('Name').fill('Brakka')
  await first.getByRole('button', { name: /Save to cloud/ }).click()
  await first.waitForURL(ONE)
  await first.getByRole('dialog').waitFor({ state: 'detached' })
  await pickClass(first, 'Fighter')
  await damage(first, 4)
  await settled(first)
  const was = await sheet(first)
  assert.match(was, / 6 \/ 10/)
  await button(first, 'Library').click()
  await button(first, 'Brakka: more actions').click()
  await first.getByRole('menuitem', { name: 'Move to folder…' }).click()
  await first.getByRole('dialog').getByLabel('New folder').fill('Vaults')
  await first.getByRole('dialog').getByRole('button', { name: 'Create' }).click()
  await button(first, /^Vaults, 1/).waitFor()
  assert.equal((await documents('characters')).length, 1)
  const address = `${APP}${EDIT}/${(await documents('characters'))[0].name.split('/').pop()}`

  const second = await computer()
  await second.getByText('No characters yet').waitFor()
  await signIn(second)
  await row(second, 'Brakka').getByText('Fighter 1').waitFor()
  await row(second, 'Brakka').getByText('Vaults').waitFor()
  await row(second, 'Brakka').getByText('Cloud').waitFor()
  await row(second, 'Brakka').click()
  assert.equal(await sheet(second), was)
  // Its own address, from a cold start: the list is waited for, not given up on.
  await second.reload()
  assert.equal(await sheet(second), was)
  assert.equal(second.url(), address)
  await damage(second, 1)
  await settled(second)
  const now = await sheet(second)
  await first.reload()
  await row(first, 'Brakka').click()
  await sheet(first)
  await first.waitForFunction((hp) => document.querySelector('.ep-hero').innerText.replace(/\s+/g, ' ').includes(hp), ' 5 / 10')
  assert.equal(await sheet(first), now)
  // Nothing of it was kept in the browser.
  assert.equal(await second.evaluate(async () => (await indexedDB.databases()).some((d) => d.name === 'critcrafter-characters') ? new Promise((resolve) => {
    const opening = indexedDB.open('critcrafter-characters', 1)
    opening.onsuccess = () => { const r = opening.result.transaction('entries').objectStore('entries').count(); r.onsuccess = () => { opening.result.close(); resolve(r.result) } }
  }) : 0), 0)
})

test('a full account says so, and the character is still there to save', async () => {
  const page = await computer()
  await signIn(page)
  const [user] = (await (await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts:query`, { method: 'POST', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: '{}' })).json()).userInfo
  await fetch(`${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/critcrafterOwners/${user.localId}`, {
    method: 'PATCH', headers: { Authorization: 'Bearer owner' }, body: JSON.stringify({ fields: { count: { integerValue: '100' }, last: { stringValue: 'seed' } } }),
  })
  await button(page, 'New character').click()
  await sheet(page)
  await pickClass(page, 'Fighter')
  await page.keyboard.press('Control+s')
  await page.getByRole('dialog').getByLabel('Name').fill('Brakka')
  await page.getByRole('button', { name: /Save to cloud/ }).click()
  await page.getByRole('alert').filter({ hasText: 'holds 100 characters' }).waitFor()
  await page.getByRole('button', { name: /Save in this browser/ }).click()
  await page.waitForURL(ONE)
  await page.getByRole('button', { name: /^Save\. Autosave is on\. Saved in this browser/ }).waitFor()
})
