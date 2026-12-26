/**
 * Deleting every cloud character, and the whole account, against the Auth, Firestore and Functions emulators. Only accounts
 * made here are deleted. Never touches production Firebase. Run with `npm run test:critcrafter-editor`.
 */
import test, { after, before, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { launchBrowser, PROJECT, servers } from './harness.mjs'

const EDIT = '/projects/critcrafter/edit'
const ONE = /\/edit\/[0-9a-f-]{36}$/
const PW = 'correct horse battery'
const ROBIN = 'robin@example.com'
const OWNER = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }

let APP, AUTH, FIRESTORE, browser, context, page, errors
before(async () => { ({ APP, AUTH, FIRESTORE } = await servers()); browser = await launchBrowser() })
after(() => browser?.close())
beforeEach(async () => {
  await fetch(`${AUTH}/emulator/v1/projects/${PROJECT}/accounts`, { method: 'DELETE' })
  await fetch(`${FIRESTORE}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' })
  errors = []
  context = await browser.newContext({ viewport: { width: 1500, height: 950 } })
  page = await context.newPage()
  page.setDefaultTimeout(30000)
  page.on('pageerror', (e) => errors.push(String(e)))
})
afterEach(async () => { await context.close(); assert.deepEqual(errors, []) })

const accounts = `identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts`
const makeAccount = (email) => fetch(`${AUTH}/${accounts}`, { method: 'POST', headers: OWNER, body: JSON.stringify({ email, password: PW, emailVerified: true }) })
const users = async () => (await (await fetch(`${AUTH}/${accounts}:query`, { method: 'POST', headers: OWNER, body: '{}' })).json()).userInfo ?? []
const at = (path) => `${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/${path}`
const put = (path, strings) => fetch(at(path), { method: 'PATCH', headers: OWNER, body: JSON.stringify({ fields: Object.fromEntries(Object.entries(strings).map(([k, v]) => [k, { stringValue: v }])) }) })
const found = async (path) => (await (await fetch(at(path), { headers: OWNER })).json())
const list = async (path) => (await found(path)).documents ?? []

const button = (name) => page.getByRole('button', { name, exact: typeof name === 'string' }).first()
const row = (name) => page.locator('tr[data-row]', { hasText: name })
const dialog = (name) => page.getByRole('dialog', { name })

async function make(name, where) {
  await button('New character').click()
  await button(/Armor class/i).waitFor()
  await page.keyboard.press('Control+s')
  await page.getByRole('dialog').getByLabel('Name').fill(name)
  await page.getByRole('button', { name: where }).click()
  await page.waitForURL(ONE)
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  await button('Library').click()
}
/** Signed in, with a browser character and two cloud ones. */
async function settledIn() {
  await makeAccount(ROBIN)
  await page.goto(APP + EDIT)
  await button('Sign in').click()
  const form = page.getByRole('dialog').last()
  await form.getByLabel('Email').fill(ROBIN)
  await form.getByLabel('Password', { exact: true }).fill(PW)
  await form.locator('button[type=submit]', { hasText: 'Sign in' }).click()
  await button('Account').waitFor()
  await make('Pip', /Save in this browser/)
  await make('Brakka', /Save to cloud/)
  await make('Ysolde', /Save to cloud/)
  return (await users())[0].localId
}
async function accountDialog(action) {
  await button('Account').click()
  await page.getByRole('menuitem', { name: 'Account…' }).click()
  await button(action).click()
}

test('deleting the cloud characters leaves nothing of them, the account, and the browser characters', async () => {
  const uid = await settledIn()
  assert.equal((await list(`critcrafterOwners/${uid}/characters`)).length, 2)
  assert.equal((await list('critcrafterShares')).length, 2)
  await accountDialog(/^Delete my cloud characters \(2\)/)
  await dialog('Delete cloud characters').getByRole('button', { name: 'Delete characters' }).click()
  await page.getByRole('alert').filter({ hasText: 'Deleted 2 cloud characters' }).waitFor()
  for (const path of ['characters', 'characterMeta', 'tables']) assert.deepEqual(await list(`critcrafterOwners/${uid}/${path}`), [], path)
  for (const path of ['critcrafterShares', 'critcrafterShareOwners']) assert.deepEqual(await list(path), [], path)
  assert.equal((await found(`critcrafterOwners/${uid}`)).fields.count.integerValue, '0')
  assert.equal((await users()).length, 1)
  await dialog('Account').getByRole('button', { name: 'Close' }).click()
  await row('Pip').getByText('This browser').waitFor()
  assert.equal(await row('Brakka').count() + await row('Ysolde').count(), 0)
})

test('deleting the account takes the password, then removes everything of it and leaves browser characters', async () => {
  const uid = await settledIn()
  await put(`timeTrackerOwners/${uid}/clients/k`, { name: 'Client' })
  await put(`gameManagerOwners/${uid}/people/p`, { name: 'Person' })
  await put('timeTrackerInvoiceLinks/mine', { ownerUid: uid })
  await put('timeTrackerInvoiceLinks/theirs', { ownerUid: 'somebody-else' })
  await row('Brakka').click()
  await button(/Armor class/i).waitFor()

  await accountDialog('Delete my account')
  const ask = dialog('Delete account')
  await ask.getByText('Everything in Time Tracker, including shared invoices').waitFor()
  await ask.getByText('Everything in Game Manager').waitFor()
  await ask.getByText('2 CritCrafter cloud characters').waitFor()
  const go = ask.getByRole('button', { name: 'Delete account' })
  assert.equal(await go.isDisabled(), true)
  await ask.getByLabel('Your password').fill('not the password')
  await go.click()
  await ask.getByRole('alert').filter({ hasText: "That password isn't right." }).waitFor()
  await page.screenshot({ path: '/private/tmp/claude-501/s/505208809412/scratchpad/t756/dialog.png' })
  assert.equal((await list(`critcrafterOwners/${uid}/characters`)).length, 2)

  await ask.getByLabel('Your password').fill(PW)
  await go.click()
  await page.getByRole('alert').filter({ hasText: 'Account deleted' }).waitFor({ timeout: 90000 })
  await button('Sign in').waitFor()
  assert.deepEqual(await users(), [])
  for (const path of [`critcrafterOwners/${uid}/characters`, `critcrafterOwners/${uid}/characterMeta`, `timeTrackerOwners/${uid}/clients`, `gameManagerOwners/${uid}/people`, 'critcrafterShares', 'critcrafterShareOwners']) {
    assert.deepEqual(await list(path), [], path)
  }
  assert.ok((await found(`critcrafterOwners/${uid}`)).error)
  assert.deepEqual((await list('timeTrackerInvoiceLinks')).map((d) => d.name.split('/').pop()), ['theirs'])
  await row('Pip').getByText('This browser').waitFor()
  await page.reload()
  await row('Pip').waitFor()
  assert.equal(await row('Brakka').count() + await row('Ysolde').count(), 0)
})

test('a Google account confirms with Google before it can be deleted', async () => {
  await page.goto(APP + EDIT)
  const throughGoogle = async (click) => {
    const [popup] = await Promise.all([page.waitForEvent('popup'), click()])
    // The account made before is offered by its address; the first time there is none.
    const known = popup.getByText(ROBIN)
    const address = popup.locator('#email-input')
    for (let i = 0; i < 20 && !popup.isClosed() && !(await address.isVisible()); i++) {
      if (await known.isVisible()) { await known.click(); return }
      await popup.getByText('Add new account').click()
      await address.waitFor({ timeout: 500 }).catch(() => {})
    }
    await address.fill(ROBIN)
    await popup.locator('#display-name-input').fill('Robin Example')
    await popup.locator('#sign-in').click()
  }
  await button('Sign in').click()
  await throughGoogle(() => page.getByRole('dialog').last().getByRole('button', { name: 'Continue with Google' }).click())
  await button('Account').waitFor()
  await accountDialog('Delete my account')
  const ask = dialog('Delete account')
  const go = ask.getByRole('button', { name: 'Delete account' })
  assert.equal(await go.isDisabled(), true)
  await throughGoogle(() => ask.getByRole('button', { name: 'Confirm with Google' }).click())
  await ask.getByRole('button', { name: 'Confirmed with Google' }).waitFor()
  await go.click()
  await page.getByRole('alert').filter({ hasText: 'Account deleted' }).waitFor({ timeout: 90000 })
  assert.deepEqual(await users(), [])
})
