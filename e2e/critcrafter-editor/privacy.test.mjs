/**
 * The privacy page and the ways to it (#805). Run with `npm run test:critcrafter-editor`.
 */
import test, { after, before, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { launchBrowser, PROJECT, servers } from './harness.mjs'

const PW = 'correct horse battery'
let APP, AUTH, browser, context, page

const admin = (path, init = {}) =>
  fetch(`${AUTH}${path}`, { ...init, headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' } })

before(async () => { ({ APP, AUTH } = await servers()); browser = await launchBrowser() })
after(() => browser?.close())
beforeEach(async () => {
  await admin(`/emulator/v1/projects/${PROJECT}/accounts`, { method: 'DELETE' })
  context = await browser.newContext()
  page = await context.newPage()
  page.setDefaultTimeout(15000)
})
afterEach(() => context.close())

/** Follow a Privacy link: it opens beside the page it was on, which stays as it was. */
async function follow(link) {
  const [opened] = await Promise.all([context.waitForEvent('page'), link.click()])
  await opened.getByRole('heading', { name: 'Who can read a shared character' }).waitFor()
  assert.equal(new URL(opened.url()).pathname, '/privacy')
  await opened.close()
}
const dialog = () => page.getByRole('dialog').last()

test('the page says who can read a shared character and how to delete things', async () => {
  await page.goto(`${APP}/privacy`)
  await page.getByText('Anyone who has a viewer link can read that character').waitFor()
  await page.getByRole('heading', { name: 'Deleting your account' }).waitFor()
})

test('it is linked from the editor\'s sign-in, account menu and account dialog', async () => {
  await admin(`/identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts`, { method: 'POST', body: JSON.stringify({ email: 'robin@example.com', password: PW, emailVerified: true }) })
  await page.goto(`${APP}/projects/critcrafter/edit`)
  await page.getByRole('button', { name: 'Sign in', exact: true }).first().click()
  await follow(dialog().getByRole('link', { name: 'Privacy' }))
  await dialog().getByLabel('Email').fill('robin@example.com')
  await dialog().getByLabel('Password', { exact: true }).fill(PW)
  await dialog().locator('button[type=submit]').click()
  const avatar = page.getByRole('button', { name: 'Account', exact: true })
  await avatar.click()
  await follow(page.getByRole('menuitem', { name: 'Privacy' }))
  await avatar.click()
  await page.getByRole('menuitem', { name: 'Account…' }).click()
  await follow(dialog().getByRole('link', { name: 'Privacy' }))
})

for (const [name, path] of [['Time Tracker', '/projects/time-tracker'], ['Game Manager', '/projects/game-manager']]) {
  test(`it is linked from ${name}'s sign-in`, async () => {
    await page.goto(APP + path)
    await follow(page.getByRole('link', { name: 'Privacy' }))
  })
}
