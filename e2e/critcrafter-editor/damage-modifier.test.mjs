/**
 * #1041 (F-sheet-15): the Strike damage modifier dialog shows the full damage and says the modifier changes its flat part.
 * Run with `npm run test:critcrafter-editor`.
 */
import test, { after, before } from 'node:test'
import { fileURLToPath } from 'node:url'
import { launchBrowser, servers } from './harness.mjs'

const DWARF = fileURLToPath(new URL('../../docs/critcrafter/fixtures/pathbuilder-exports/dwarf-fighter-toughness.json', import.meta.url))

let APP, browser
before(async () => { ({ APP } = await servers()); browser = await launchBrowser() })
after(() => browser?.close())

test('the Fist damage modifier dialog shows the full damage, and previews a change to its flat part', async () => {
  const context = await browser.newContext({ viewport: { width: 1500, height: 950 } })
  const page = await context.newPage()
  page.setDefaultTimeout(60000)
  await page.goto(`${APP}/projects/critcrafter/edit`)
  await page.getByRole('button', { name: 'Import from Pathbuilder' }).first().click()
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: /choose its JSON file/i }).click()])
  await chooser.setFiles(DWARF)
  await page.getByText(/From the import/).first().waitFor({ timeout: 60000 })

  await page.getByRole('tab', { name: /Weapons/ }).click()
  await page.locator('.cc-card').filter({ hasText: 'Fist' }).getByRole('button', { name: /Strike/ }).click()
  await page.getByRole('button', { name: 'Edit damage modifier' }).click()
  const dialog = page.getByRole('dialog', { name: 'Edit modifier' })
  await dialog.getByText(/Damage 1d4\+4 bludgeoning/).waitFor()
  await dialog.getByText(/The modifier changes the flat part \(calculated \+4\)/).waitFor()
  await dialog.getByLabel(/^Modifier/).fill('2')
  await dialog.getByText(/Damage 1d4\+6 bludgeoning/).waitFor()
  await context.close()
})
