/**
 * #1046 (F-spells-02): a cleric's top rank on the Spells tab says which slots are the Healing font's, and that they are Heal only.
 * Run with `npm run test:critcrafter-editor`.
 */
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { launchBrowser, servers } from './harness.mjs'

const CLERIC = new URL('../../docs/critcrafter/fixtures/pathmuncher/exports/generated/cleric-01.json', import.meta.url)

let APP, browser
before(async () => { ({ APP } = await servers()); browser = await launchBrowser() })
after(() => browser?.close())

test('a level 5 cleric of Sarenrae sees the font slots counted apart on rank 3', async () => {
  const page = await (await browser.newContext({ viewport: { width: 1500, height: 950 } })).newPage()
  page.setDefaultTimeout(30000)
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(APP + '/projects/critcrafter/edit')
  const data = JSON.parse(readFileSync(CLERIC, 'utf8'))
  ;(data.build ?? data).level = 5
  await page.getByRole('button', { name: 'Import from Pathbuilder' }).first().click()
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: /choose its JSON file/i }).click()])
  await chooser.setFiles({ name: 'cleric.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) })
  await page.getByText(/From the import/).first().waitFor({ timeout: 120000 })

  await page.getByRole('tab', { name: 'Spells' }).click()
  const caption = page.getByText('2 slots + 5 Healing font (Heal only)')
  await caption.waitFor()
  await caption.scrollIntoViewIfNeeded()
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT })
  assert.deepEqual(errors, [])
})
