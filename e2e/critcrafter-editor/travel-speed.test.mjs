/** #1035 (F-sheet-03): travel speed sits under Speed, with a breakdown of its own. Run with `npm run test:critcrafter-editor`. */
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { launchBrowser, servers } from './harness.mjs'

// A Human with Hardy Traveler.
const ALCHEMIST = fileURLToPath(new URL('../../docs/critcrafter/fixtures/pathmuncher/exports/generated/alchemist-02.json', import.meta.url))

let APP, browser
before(async () => { ({ APP } = await servers()); browser = await launchBrowser() })
after(() => browser?.close())

test('the travel speed line under Speed opens its own breakdown, with Hardy Traveler in it', async () => {
  const context = await browser.newContext({ viewport: { width: 1500, height: 950 } })
  const page = await context.newPage()
  page.setDefaultTimeout(20000)
  await page.goto(`${APP}/projects/critcrafter/edit`)
  await page.getByRole('button', { name: 'Import from Pathbuilder' }).first().click()
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: /choose its JSON file/i }).click()])
  await chooser.setFiles(ALCHEMIST)
  await page.getByText(/From the import/).first().waitFor({ timeout: 60000 })

  const speed = page.getByRole('button', { name: /^SPEED/ })
  const travel = page.getByRole('button', { name: /^Travel \d+ ft/ })
  const feet = async (button) => Number((await button.innerText()).match(/(\d+) ft/)[1])
  assert.equal(await feet(travel), await feet(speed) + 10)
  assert.ok((await travel.boundingBox()).y >= (await speed.boundingBox()).y + (await speed.boundingBox()).height - 1, 'under Speed')

  await travel.click()
  const dialog = page.getByRole('dialog')
  await dialog.getByText('Travel Speed').first().waitFor()
  await dialog.getByText('Hardy Traveler').waitFor()
  await context.close()
})
