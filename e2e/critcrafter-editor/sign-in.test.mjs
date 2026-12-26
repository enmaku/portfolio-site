/**
 * The site's sign-in, in a browser, against the Auth emulator. Never touches production Firebase.
 * How to start the two servers it needs: e2e/critcrafter-editor/README.md. Then: npm run test:critcrafter-editor
 */
import test, { after, before, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const APP = process.env.E2E_APP_URL || 'http://localhost:9051'
const AUTH = `http://${process.env.E2E_AUTH_EMULATOR_HOST || '127.0.0.1:9099'}`
const PROJECT = 'demo-critcrafter'
const EDIT = '/projects/critcrafter/edit'
const PW = 'correct horse battery'
const YSOLDE = '00000000-0000-4000-8000-000000000100' // one of the toy characters of library/local.js, until the cloud is real

const admin = (path, init = {}) =>
  fetch(`${AUTH}${path}`, { ...init, headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' } }).then((r) => r.json())
const codes = async (email, type) => (await admin(`/emulator/v1/projects/${PROJECT}/oobCodes`)).oobCodes.filter((c) => c.email === email && c.requestType === type)
const account = async (email) => (await admin(`/identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts:query`, { method: 'POST', body: '{}' })).userInfo?.find((u) => u.email === email)
const makeAccount = (email, verified = true) =>
  admin(`/identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts`, { method: 'POST', body: JSON.stringify({ email, password: PW, emailVerified: verified }) })

let browser, context, page, live
before(async () => { browser = await chromium.launch() })
after(() => browser.close())
beforeEach(async () => {
  await admin(`/emulator/v1/projects/${PROJECT}/accounts`, { method: 'DELETE' })
  // As in production: Firebase doesn't say whether an address has an account.
  await admin(`/emulator/v1/projects/${PROJECT}/config`, { method: 'PATCH', body: JSON.stringify({ emailPrivacyConfig: { enableImprovedEmailPrivacy: true } }) })
  context = await browser.newContext()
  await context.addInitScript(() => localStorage.setItem('critcrafter-samples', '1'))
  live = []
  context.on('request', (r) => { if (/^https:\/\/(identitytoolkit|securetoken)\.googleapis\.com/.test(r.url())) live.push(r.url()) })
  page = await context.newPage()
  page.setDefaultTimeout(15000)
})
afterEach(async () => {
  assert.deepEqual(live, [], 'nothing reached the live Auth service')
  await context.close()
})

const dialog = () => page.getByRole('dialog').last()
const toast = (text) => page.getByRole('alert').filter({ hasText: text }).first().waitFor()
const avatar = () => page.getByRole('button', { name: 'Account', exact: true })
const signInButton = () => page.getByRole('button', { name: 'Sign in', exact: true }).first()
async function openEditor(path = EDIT) { await page.goto(APP + path) }
async function fillIn(email, password) {
  await dialog().getByLabel('Email').fill(email)
  if (password) await dialog().getByLabel('Password', { exact: true }).fill(password)
}
const submit = (name) => dialog().locator('button[type=submit]', { hasText: name }).click()
/** Click something that opens Google's window, and choose a new account in it. */
async function throughGoogle(click, email) {
  const [popup] = await Promise.all([page.waitForEvent('popup'), click()])
  const address = popup.locator('#email-input')
  // The emulator's page shows this button before it works, so click until the form appears.
  for (let i = 0; i < 20 && !(await address.isVisible()); i++) {
    await popup.getByText('Add new account').click()
    await address.waitFor({ timeout: 500 }).catch(() => {})
  }
  await address.fill(email)
  await popup.locator('#display-name-input').fill('Robin Example')
  await popup.locator('#sign-in').click()
}

test('a cloud character asks for a sign-in, and Google opens it', async () => {
  await openEditor()
  await page.getByText('Ysolde Vane').first().click()
  await dialog().getByText('Sign in to open “Ysolde Vane”.').waitFor()
  await throughGoogle(() => dialog().getByRole('button', { name: 'Continue with Google' }).click(), 'robin@example.com')
  await page.waitForURL(/\/edit\/[0-9a-f-]{36}$/)
  await avatar().waitFor()
  assert.equal((await account('robin@example.com')).providerUserInfo[0].providerId, 'google.com')
})

test('cancelling leaves nothing waiting', async () => {
  await makeAccount('robin@example.com')
  await openEditor()
  await page.getByText('Ysolde Vane').first().click()
  await dialog().getByRole('button', { name: 'Close' }).click()
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  await signInButton().click()
  await fillIn('robin@example.com', PW)
  await submit('Sign in')
  await avatar().waitFor()
  await page.waitForTimeout(500)
  assert.equal(new URL(page.url()).pathname, EDIT)
})

test('email sign-up: confirm the address, then the action goes on', async () => {
  await openEditor()
  await page.getByText('Ysolde Vane').first().click()
  await dialog().getByRole('button', { name: 'Create account' }).click()
  await fillIn('new@example.com', PW)
  await submit('Create account')
  await dialog().getByText('We sent a link to new@example.com.').waitFor()
  await dialog().getByRole('button', { name: "I've confirmed" }).click()
  await toast("isn't confirmed yet")
  assert.equal(new URL(page.url()).pathname, EDIT)
  const [sent] = await codes('new@example.com', 'VERIFY_EMAIL')
  await fetch(sent.oobLink)
  await dialog().getByRole('button', { name: "I've confirmed" }).click()
  await page.waitForURL(/\/edit\/[0-9a-f-]{36}$/)
})

test('a forgotten password can be reset, and nothing tells which addresses have accounts', async () => {
  await makeAccount('has@example.com')
  await openEditor()
  await signInButton().click()
  const said = []
  for (const email of ['has@example.com', 'none@example.com']) {
    await fillIn(email, 'not the password')
    await submit('Sign in')
    said.push(await dialog().getByRole('alert').innerText())
    await dialog().getByRole('button', { name: 'Forgot password?' }).click()
    await submit('Send link')
    said.push((await dialog().getByText(/has an account, a link/).innerText()).replace(email, 'X'))
    await dialog().getByRole('button', { name: 'Back to sign in' }).click()
  }
  assert.deepEqual(said.slice(0, 2), said.slice(2))
  await dialog().getByRole('button', { name: 'Create account' }).click()
  await fillIn('has@example.com', PW)
  await submit('Create account')
  assert.match(await dialog().getByRole('alert').innerText(), /^We couldn't create an account with that email\. If you already have one/)

  assert.equal((await codes('none@example.com', 'PASSWORD_RESET')).length, 0)
  const [link] = await codes('has@example.com', 'PASSWORD_RESET')
  await fetch(`${link.oobLink}&newPassword=a-brand-new-one`)
  await dialog().getByRole('button', { name: 'Back to sign in' }).click()
  await fillIn('has@example.com', 'a-brand-new-one')
  await submit('Sign in')
  await avatar().waitFor()
})

test('the session survives a reload, and signing out leaves browser characters alone', async () => {
  await makeAccount('robin@example.com')
  await openEditor()
  await signInButton().click()
  await fillIn('robin@example.com', PW)
  await submit('Sign in')
  await avatar().waitFor()
  await page.reload()
  await avatar().click()
  await page.getByText('Sign out').click()
  await signInButton().waitFor()
  await page.getByText('Pip Thistledown').first().click()
  await page.waitForURL(/\/edit\/[0-9a-f-]{36}$/)
})

test('a cloud character reached by its address, signed out, asks for a sign-in and then opens', async () => {
  await makeAccount('robin@example.com')
  await openEditor(`${EDIT}/${YSOLDE}`)
  await dialog().getByText('Sign in to open “Ysolde Vane”.').waitFor()
  assert.equal(new URL(page.url()).pathname, EDIT)
  await fillIn('robin@example.com', PW)
  await submit('Sign in')
  await page.waitForURL(`**${EDIT}/${YSOLDE}`)
})

for (const { name, path, id } of [
  { name: 'Game Manager', path: '/projects/game-manager', id: 'gm' },
  { name: 'Time Tracker', path: '/projects/time-tracker', id: 'tt' },
]) {
  const panel = () => page.getByTestId(`${id}-auth-sign-in-form`)
  test(`${name}: email and Google sign-in work, and the editor shares the session`, async () => {
    await openEditor(path)
    await page.getByTestId(`${id}-auth-email-input`).fill('gm@example.com')
    await page.getByTestId(`${id}-auth-password-input`).fill(PW)
    await page.getByTestId(`${id}-auth-create-account-btn`).click()
    await panel().waitFor({ state: 'detached' })
    await openEditor()
    await avatar().click()
    await page.getByText('Confirm your email to use the cloud.').waitFor()
    await page.getByText('Sign out').click()
    await signInButton().waitFor()
    await openEditor(path)
    await panel().waitFor()
    await page.getByTestId(`${id}-auth-email-input`).fill('gm@example.com')
    await page.getByTestId(`${id}-auth-password-input`).fill(PW)
    await page.getByTestId(`${id}-auth-sign-in-btn`).click()
    await panel().waitFor({ state: 'detached' })
    await openEditor()
    await avatar().click()
    await page.getByText('Sign out').click()
    await signInButton().waitFor()
    await openEditor(path)
    await throughGoogle(() => page.getByTestId(`${id}-auth-google-btn`).click(), 'google@example.com')
    await panel().waitFor({ state: 'detached' })
  })
}
