/**
 * #1053: the shield card damages and repairs a shield, and what was done is kept.
 * Run with `npm run test:critcrafter-editor`.
 */
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { launchBrowser, servers } from './harness.mjs'
import { audit } from './axe.mjs'

let APP, browser
before(async () => { ({ APP } = await servers()); browser = await launchBrowser() })
after(() => browser?.close())

test('a shield is damaged to Broken and repaired from its card, and is kept over a reload', async () => {
  const page = await (await browser.newContext({ viewport: { width: 1500, height: 950 } })).newPage()
  page.setDefaultTimeout(20000)
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(APP + '/projects/critcrafter/edit')
  await page.getByText('No characters yet').waitFor({ timeout: 120000 })
  await page.getByRole('button', { name: /New character/ }).first().click()
  await page.getByRole('button', { name: /Armor class/i }).waitFor()
  await page.keyboard.press('Control+s')
  await page.getByRole('dialog').getByLabel('Name').fill('Bulwark')
  await page.getByRole('button', { name: /Save in this browser/ }).click()
  await page.waitForURL(/\/edit\/[0-9a-f-]{36}$/)
  await page.getByRole('dialog').waitFor({ state: 'detached' })

  await page.getByRole('tab', { name: /^Gear/ }).click()
  await page.getByRole('button', { name: 'Add item' }).first().click()
  const items = page.getByRole('dialog', { name: 'Add an item' })
  await items.getByRole('combobox', { name: 'Search items' }).fill('Steel Shield')
  await items.getByRole('option', { name: /^Steel Shield/ }).first().click()
  await items.getByRole('button', { name: 'Add free' }).click()
  await items.getByRole('button', { name: 'Add', exact: true }).click()
  await items.waitFor({ state: 'detached' })
  await page.getByRole('tab', { name: /^Defense/ }).click()

  const hp = page.getByRole('dialog', { name: 'Shield hit points' })
  const change = async (name, amount) => {
    await page.getByRole('button', { name: `${name}: Steel Shield` }).click()
    await audit(page, `the keypad, ${name}`)
    for (const digit of amount) await hp.getByRole('button', { name: digit, exact: true }).click()
    await hp.getByRole('button', { name: 'Apply' }).click()
    await hp.waitFor({ state: 'detached' })
  }
  await page.getByRole('button', { name: 'Steel Shield: equipped' }).click()
  await page.getByRole('button', { name: 'Steel Shield: raised' }).click()
  await page.getByText('Raised, +2 AC · Hardness 5 · HP 20/20 · BT 10').waitFor()
  await change('Damage Shield', '10')
  await page.getByText('HP 10/20 · BT 10 · BROKEN').waitFor()
  await audit(page, 'the Defense tab with a broken shield')
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT })

  await page.getByRole('button', { name: /^Save\. Autosave is on\. Saved/ }).waitFor()
  await page.waitForTimeout(1500) // table state is stored beside the document as it happens
  await page.reload()
  await page.getByRole('tab', { name: /^Defense/ }).click()
  await page.getByText('HP 10/20 · BT 10 · BROKEN').waitFor({ timeout: 120000 })

  await change('Repair Shield', '99')
  await page.getByText('HP 20/20 · BT 10').waitFor()
  assert.equal(await page.getByText('BROKEN').count(), 0)
  assert.deepEqual(errors, [])
})
