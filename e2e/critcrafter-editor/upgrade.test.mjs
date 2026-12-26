/**
 * Rules updates and out-of-date tabs, in the running app: a stored character is given another bundle stamp, and the published
 * manifest is answered with a later version. Run with `npm run test:critcrafter-editor`.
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
  page = await context.newPage()
  page.setDefaultTimeout(20000)
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(APP + EDIT)
})
afterEach(async () => { await context.close(); assert.deepEqual(errors, []) })

const button = (name) => page.getByRole('button', { name, exact: typeof name === 'string' }).first()
const sheet = () => button(/Armor class/i).waitFor()
const banner = () => page.getByText('Rules updated since this character was last saved')
const saveState = (name) => page.getByRole('button', { name }).waitFor()

async function create(name) {
  await button('New character').click()
  await sheet()
  await button(/^Class/).click()
  await page.getByRole('dialog').getByRole('option', { name: /^Fighter/ }).first().click()
  await page.getByRole('dialog').getByRole('button', { name: 'Accept' }).click()
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  await page.keyboard.press('Control+s')
  await page.getByRole('dialog').getByLabel('Name').fill(name)
  await page.getByRole('button', { name: /Save in this browser/ }).click()
  await page.waitForURL(ONE)
  await page.getByRole('dialog').waitFor({ state: 'detached' })
}

/** The stored documents, or put each back under `stamp` with its snapshot's HP moved by `hp`. */
const stored = (change) => page.evaluate((change) => new Promise((resolve, reject) => {
  const opening = indexedDB.open('critcrafter-characters', 1)
  opening.onerror = () => reject(opening.error)
  opening.onsuccess = () => {
    const t = opening.result.transaction('documents', change ? 'readwrite' : 'readonly')
    const r = t.objectStore('documents').getAll()
    r.onsuccess = () => {
      if (change) {
        for (const d of r.result) {
          d.rules.bundle = d.computed.bundle = change.stamp
          d.computed.sheet.stats.hp.value += change.hp || 0
          t.objectStore('documents').put(d, d.id)
        }
      }
      t.oncomplete = () => { opening.result.close(); resolve(r.result) }
    }
  }
}), change)

test('a character from older rules shows what changed, is saved by Autosave, and does not tell again', async () => {
  await create('Brakka')
  const current = (await stored())[0].rules.bundle
  await stored({ stamp: '0-old', hp: -2 })
  await page.reload()
  await sheet()
  await banner().waitFor()
  await page.getByText('1 number changed').click()
  await page.getByText(/Max HP: \d+ → \d+/).waitFor()
  await page.screenshot({ path: `${process.env.SHOTS}/updated.png` })
  await saveState(/^Save\. Autosave is on\. Saved/)
  assert.equal((await stored())[0].rules.bundle, current)
  await button('Dismiss rules update').click()
  await banner().waitFor({ state: 'detached' })
  await page.reload()
  await sheet()
  assert.equal(await banner().count(), 0)
})

test('a tab that comes back after a release offers Reload, and does not reload by itself', async () => {
  await create('Brakka')
  await page.evaluate(() => { window.stayed = true })
  await page.route('**/critcrafter/rules/manifest.json', async (route) => {
    const manifest = await (await route.fetch()).json()
    await route.fulfill({ json: { ...manifest, version: manifest.version + 1, bundle: `${manifest.version + 1}-later` } })
  })
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await page.getByText('A new version of the editor is available.').waitFor()
  assert.equal(await page.evaluate(() => window.stayed), true)
  await page.screenshot({ path: `${process.env.SHOTS}/reload.png` })
  await button('Reload').waitFor()
})

test('a character from newer rules waits for a reload when there are newer ones to get', async () => {
  await create('Brakka')
  await stored({ stamp: '999-new' })
  // The editor loads the published bundle; the release lands before the character is opened.
  let reads = 0
  await page.route('**/critcrafter/rules/manifest.json', async (route) => {
    const manifest = await (await route.fetch()).json()
    await route.fulfill({ json: reads++ ? { ...manifest, version: 999, bundle: '999-new' } : manifest })
  })
  await page.reload()
  await page.getByText('Reload to open this character').waitFor()
  assert.equal(await page.getByRole('button', { name: /Armor class/i }).count(), 0)
})

test('after a rollback a character from newer rules is read-only', async () => {
  await create('Brakka')
  await stored({ stamp: '999-new' })
  const before = await stored()
  await page.reload()
  await sheet()
  await page.getByText(/Read-only: this character was saved with newer rules/).waitFor()
  assert.equal(await page.getByRole('button', { name: /^Save\./ }).count(), 0)
  await page.screenshot({ path: `${process.env.SHOTS}/readonly.png` })
  // What was chosen can be read, not changed.
  await button(/^Class/).click()
  await page.getByRole('dialog').waitFor()
  assert.equal(await page.getByRole('dialog').getByRole('button', { name: 'Accept' }).count(), 0)
  await page.keyboard.press('Escape')
  await page.keyboard.press('Control+s')
  assert.deepEqual(await stored(), before)
})
