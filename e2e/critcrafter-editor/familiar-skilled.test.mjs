/**
 * #1052 (F-pets-09): the sweep's steps. One "Skilled" entry, taken more than once, each take for another skill, and the
 * card shows the skills. Run with `npm run test:critcrafter-editor`.
 */
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { launchBrowser, servers } from './harness.mjs'
import { violations } from './axe.mjs'

const WITCH = fileURLToPath(new URL('../../docs/critcrafter/fixtures/pathbuilder-exports/witch-familiar-skilled-resistance.json', import.meta.url))

let APP, browser
before(async () => { ({ APP } = await servers()); browser = await launchBrowser() })
after(() => browser?.close())

test('Skilled is one entry, taken twice for two skills, and the card names them', async () => {
  const page = await (await browser.newContext({ viewport: { width: 1500, height: 950 } })).newPage()
  page.setDefaultTimeout(30000)
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(APP + '/projects/critcrafter/edit')
  await page.getByRole('button', { name: 'Import from Pathbuilder' }).first().click()
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: /choose its JSON file/i }).click()])
  await chooser.setFiles(WITCH)
  await page.getByText(/From the import/).first().waitFor({ timeout: 120000 })
  await page.getByRole('tab', { name: /Pets/ }).click()

  const dialog = page.getByRole('dialog')
  const open = async (label) => {
    const row = page.getByRole('button', { name: label }).last()
    if (!await row.isVisible()) await page.getByRole('button', { name: /Choices/ }).first().click()
    await row.click()
  }
  const close = async () => {
    await dialog.getByRole('button', { name: 'Accept' }).click()
    await dialog.waitFor({ state: 'detached' })
  }

  await open(/Abilities today/)
  await dialog.getByRole('textbox', { name: 'Search' }).fill('Skilled')
  const entries = dialog.getByRole('option')
  await entries.first().waitFor()
  assert.equal(await entries.count(), 1)
  // Make room for two takes whatever the import ticked.
  await dialog.getByRole('textbox', { name: 'Search' }).fill('')
  const ticked = dialog.getByRole('option', { selected: true })
  while (await ticked.count()) await ticked.first().click()
  const skilled = dialog.getByRole('option', { name: /^Skilled/ })
  await skilled.click()
  await dialog.getByRole('button', { name: 'Take again' }).click()
  await skilled.getByText('Taken 2 times').waitFor()
  // Every option of a checklist picker has its own checkbox, which axe calls nested: older than this ticket, left out here.
  await page.waitForFunction(() => !document.querySelector('[class*="q-transition--"]'))
  assert.deepEqual((await violations(page)).filter((v) => !v.startsWith('nested-interactive')), [])
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT.replace('.png', '-picker.png') })
  await close()

  for (const [label, skill] of [[/Skilled: skill 1/, 'Arcana'], [/Skilled: skill 2/, 'Nature']]) {
    await open(label)
    await dialog.getByRole('option', { name: skill, exact: true }).click()
    await close()
  }
  await page.getByText('Skilled (Arcana, Nature)').first().waitFor()
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT.replace('.png', '-card.png') })
  assert.deepEqual(errors, [])
})
