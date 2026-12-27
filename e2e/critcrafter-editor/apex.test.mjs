/** #1037 (F-gear-07): with two apex items invested, the Gear tab and each item say which one applies. Run with `npm run test:critcrafter-editor`. */
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { launchBrowser, servers } from './harness.mjs'
import { audit } from './axe.mjs'

const WIZARD = fileURLToPath(new URL('../../docs/critcrafter/fixtures/pathmuncher/exports/142926-wizard20.json', import.meta.url))

let APP, browser
before(async () => { ({ APP } = await servers()); browser = await launchBrowser() })
after(() => browser?.close())

test('two invested apex items both stay invested, and the screen says which one applies', async () => {
  const page = await (await browser.newContext({ viewport: { width: 1500, height: 950 } })).newPage()
  page.setDefaultTimeout(20000)
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(APP + '/projects/critcrafter/edit')
  // A level 20 character, the quick way.
  await page.getByRole('button', { name: 'Import from Pathbuilder' }).first().click()
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: /choose its JSON file/i }).click()])
  await chooser.setFiles(WIZARD)
  await page.getByText(/From the import/).first().waitFor({ timeout: 60000 })
  await page.getByRole('tab', { name: /^Gear/ }).click()
  const items = page.getByRole('dialog', { name: 'Add an item' })
  for (const name of ['Belt of Long Life', 'Bracers of Strength']) {
    await page.getByRole('button', { name: 'Add item' }).first().click()
    await items.getByRole('button', { name: 'Add free' }).click()
    await items.getByRole('combobox', { name: 'Search items' }).fill(name)
    await items.getByRole('option', { name: new RegExp(`^${name}`) }).first().click()
    await items.getByRole('button', { name: 'Add', exact: true }).click()
    await items.waitFor({ state: 'detached' })
  }
  const applies = 'Apex: raising Constitution'
  const idle = 'Apex: not raising Strength. Only one apex item works: Belt of Long Life'
  const gem = (name) => page.getByRole('button', { name: new RegExp(`^${name}: invested`) }).first()
  await gem('Belt of Long Life').click()
  assert.equal(await page.getByText(/^Apex:/).count(), 0, 'nothing to say with one apex item')
  await gem('Bracers of Strength').click()

  await page.getByText(applies).waitFor()
  await page.getByText(idle).waitFor()
  for (const name of ['Belt of Long Life', 'Bracers of Strength']) assert.equal(await gem(name).getAttribute('aria-pressed'), 'true')
  await audit(page, 'the Gear tab with two apex items')
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT })

  await page.getByRole('button', { name: 'Bracers of Strength', exact: true }).first().click()
  // A worn item's row leads to its place on the Defense tab, which says it too.
  await page.getByRole('tab', { name: /^Defense/, selected: true }).waitFor()
  await page.getByRole('button', { name: 'Add item' }).waitFor({ state: 'detached' }) // the Gear panel has slid away
  await page.getByText(idle).waitFor()
  await page.locator('.ep-flash').waitFor({ state: 'detached' }) // the jump's passing highlight
  await audit(page, 'the Defense tab with two apex items')
  await page.getByRole('button', { name: 'Bracers of Strength', exact: true }).first().click()
  const dialog = page.getByRole('dialog', { name: 'Bracers of Strength' })
  await dialog.getByText(idle).waitFor()
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT.replace('.png', '-dialog.png') })
  assert.deepEqual(errors, [])
})
