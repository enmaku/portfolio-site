/**
 * #1045 (F-spells-01): in the Spell Mastery step, other spells of a picked rank are hidden until Show ineligible.
 * Run with `npm run test:critcrafter-editor`.
 */
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { launchBrowser, servers } from './harness.mjs'
import { audit } from './axe.mjs'

const WIZARD = new URL('../../docs/critcrafter/fixtures/pathmuncher/exports/142926-wizard20.json', import.meta.url)

let APP, browser
before(async () => { ({ APP } = await servers()); browser = await launchBrowser() })
after(() => browser?.close())

test('choosing Alarm hides the other rank 1 spells, and Show ineligible lists them with the reason', async () => {
  const page = await (await browser.newContext({ viewport: { width: 1500, height: 950 } })).newPage()
  page.setDefaultTimeout(30000)
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(APP + '/projects/critcrafter/edit')
  // The same wizard with Spell Mastery as the level 20 feat, and two rank 1 spells sure to be in the book.
  const data = JSON.parse(readFileSync(WIZARD, 'utf8'))
  const build = data.build ?? data
  build.feats.find((f) => f[0] === "Archwizard's Might")[0] = 'Spell Mastery'
  const book = build.spellCasters.find((c) => c.name === 'Wizard').spells
  let first = book.find((s) => s.spellLevel === 1)
  if (!first) book.push(first = { spellLevel: 1, list: [] })
  first.list = [...new Set([...first.list, 'Alarm', 'Fear'])]
  await page.getByRole('button', { name: 'Import from Pathbuilder' }).first().click()
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: /choose its JSON file/i }).click()])
  await chooser.setFiles({ name: 'wizard.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) })
  await page.getByText(/From the import/).first().waitFor({ timeout: 120000 })

  await page.getByText('Spell Mastery', { exact: true }).last().click()
  const spells = page.getByRole('listbox', { name: 'Spells' })
  const row = (name) => spells.getByRole('option', { name: new RegExp(`${name}\\b`) })
  await row('Alarm').click()
  assert.equal(await row('Alarm').getAttribute('aria-selected'), 'true')
  await row('Fear').waitFor({ state: 'detached' })

  await page.getByRole('switch', { name: 'Show ineligible' }).click()
  await row('Fear').getByText('rank 1 already picked').waitFor()
  assert.equal(await row('Fear').getAttribute('aria-disabled'), 'true')
  await row('Fear').click({ force: true }) // it is disabled
  assert.equal(await row('Fear').getAttribute('aria-selected'), 'false')
  await audit(page, 'the Spell Mastery step with ineligible spells shown')
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT })
  assert.deepEqual(errors, [])
})
