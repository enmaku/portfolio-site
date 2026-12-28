/**
 * #1034 (F-sheet-01): a number with situational bonuses wears an asterisk, and hovering or focusing what it sits in lists each
 * with when it applies. Run with `npm run test:critcrafter-editor`.
 */
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { launchBrowser, servers } from './harness.mjs'

const DWARF = fileURLToPath(new URL('../../docs/critcrafter/fixtures/pathbuilder-exports/dwarf-fighter-toughness.json', import.meta.url))

let APP, browser
before(async () => { ({ APP } = await servers()); browser = await launchBrowser() })
after(() => browser?.close())

test('Fortitude has an asterisk, and its tooltip says when each Rock Dwarf bonus applies', async () => {
  const context = await browser.newContext({ viewport: { width: 1500, height: 950 } })
  const page = await context.newPage()
  page.setDefaultTimeout(20000)
  await page.goto(`${APP}/projects/critcrafter/edit`)
  await page.getByRole('button', { name: 'Import from Pathbuilder' }).first().click()
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: /choose its JSON file/i }).click()])
  await chooser.setFiles(DWARF)
  await page.getByText(/From the import/).first().waitFor({ timeout: 60000 })

  const row = page.getByRole('group', { name: 'Saves' }).getByRole('button', { name: /Fortitude/ })
  assert.ok(await row.locator('.ep-sit').isVisible(), 'the asterisk')
  const total = (await row.innerText()).match(/[+-]\d+/)[0]
  const lines = [/Rock Dwarf: \+2 circumstance against Shove, Trip or Reposition/, /Rock Dwarf: \+2 circumstance against effects that would knock you prone/]
  const tip = page.locator('.q-tooltip')

  // Hovering the item, away from the number itself.
  await row.getByText('Fortitude').hover()
  for (const line of lines) await tip.getByText(line).waitFor()
  await page.mouse.move(0, 0)
  await tip.waitFor({ state: 'detached' })

  // The keyboard's way in: arrow onto it, as through the list.
  await row.focus()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowUp')
  // Reflex's tooltip, passed on the way, has left.
  await page.waitForFunction(() => document.querySelectorAll('.q-tooltip').length === 1)
  for (const line of lines) await tip.getByText(line).waitFor()

  // No switch, and the total is the one it was.
  assert.equal(await tip.locator('[role="switch"], input').count(), 0)
  assert.equal((await row.innerText()).match(/[+-]\d+/)[0], total)
  await context.close()
})
