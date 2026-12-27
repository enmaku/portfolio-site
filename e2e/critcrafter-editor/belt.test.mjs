/** #1038 (F-gear-13): the Belt of Long Life gives its temporary HP on screen, and says so. Run with `npm run test:critcrafter-editor`. */
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { launchBrowser, servers } from './harness.mjs'

let APP, browser
before(async () => { ({ APP } = await servers()); browser = await launchBrowser() })
after(() => browser?.close())

test('investing the belt and taking a 24 h rest show its 15 temporary HP, each with a message', async () => {
  const page = await (await browser.newContext({ viewport: { width: 1500, height: 950 } })).newPage()
  page.setDefaultTimeout(20000)
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(APP + '/projects/critcrafter/edit')
  await page.getByText('No characters yet').waitFor({ timeout: 120000 })
  await page.getByRole('button', { name: /New character/ }).first().click()
  await page.getByRole('button', { name: /Armor class/i }).waitFor()

  await page.getByRole('tab', { name: /^Gear/ }).click()
  await page.getByRole('button', { name: 'Add item' }).first().click()
  const items = page.getByRole('dialog', { name: 'Add an item' })
  await items.getByText('Show higher-level').click() // a level 17 item on a level 1 character
  await items.getByRole('combobox', { name: 'Search items' }).fill('Belt of Long Life')
  await items.getByRole('option', { name: /^Belt of Long Life/ }).first().click()
  await items.getByRole('button', { name: 'Add free' }).click()
  await items.getByRole('button', { name: 'Add', exact: true }).click()
  await items.waitFor({ state: 'detached' })

  await page.getByRole('button', { name: /^Belt of Long Life: invested/ }).first().click()
  await page.getByText('15 temporary HP from Belt of Long Life').waitFor()
  await page.getByText('+15 temp').waitFor()

  await page.getByRole('button', { name: '24 h', exact: true }).click()
  await page.getByText(/24 h: .*15 temp HP from Belt of Long Life/).waitFor()
  await page.getByText('+15 temp').waitFor()
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT })
  assert.deepEqual(errors, [])
})
