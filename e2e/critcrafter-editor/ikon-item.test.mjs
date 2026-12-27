/**
 * #1044: an Exemplar ikon with nothing carried to go into says what it needs and offers to add it.
 * Run with `npm run test:critcrafter-editor`.
 */
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { launchBrowser, servers } from './harness.mjs'

let APP, browser
before(async () => { ({ APP } = await servers()); browser = await launchBrowser() })
after(() => browser?.close())

test('an ikon with no item to go into says what it needs, and one added from there is listed', async () => {
  const page = await (await browser.newContext({ viewport: { width: 1500, height: 950 } })).newPage()
  page.setDefaultTimeout(20000)
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(APP + '/projects/critcrafter/edit')
  await page.getByText('No characters yet').waitFor({ timeout: 120000 })
  await page.getByRole('button', { name: /New character/ }).first().click()
  await page.getByRole('button', { name: /Armor class/i }).waitFor()

  const dialog = page.getByRole('dialog').first()
  const pick = async (step, name) => {
    await page.getByRole('button', { name: step }).first().click()
    await dialog.getByRole('combobox').fill(name)
    await dialog.getByRole('option', { name }).first().click()
    await dialog.getByRole('button', { name: 'Accept' }).click()
    await dialog.waitFor({ state: 'detached' })
  }
  await pick(/^Class\b/, 'Exemplar')
  await pick(/First ikon/, 'Bands of Imprisonment')

  await page.getByRole('button', { name: /Bands of Imprisonment: your item/ }).first().click()
  await dialog.getByText('It needs: worn anklets, bracers, or circlet').waitFor()
  await dialog.getByRole('button', { name: 'Add an item' }).click()

  const items = page.getByRole('dialog', { name: 'Add an item' })
  // It opens on worn items: take the first one.
  await items.getByRole('tab', { name: /Worn items/, selected: true }).waitFor()
  const first = items.getByRole('option').first()
  const name = (await first.locator('.q-item__label').first().innerText()).trim()
  await first.click()
  await items.getByRole('button', { name: 'Add free' }).click()
  await items.getByRole('button', { name: 'Add', exact: true }).click()
  await items.waitFor({ state: 'detached' })

  const listed = dialog.getByRole('button', { name })
  await listed.waitFor()
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await dialog.waitFor({ state: 'detached' })
  await page.getByRole('button', { name: /Bands of Imprisonment: your item/ }).first().click()
  await listed.waitFor()
  assert.deepEqual(errors, [])
})
