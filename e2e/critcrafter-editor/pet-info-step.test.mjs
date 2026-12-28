/**
 * #1051 (F-pets-08): an information-only pet step is an explanation with Close only, and the level walk skips it.
 * Run with `npm run test:critcrafter-editor`.
 */
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { launchBrowser, servers } from './harness.mjs'
import { audit } from './axe.mjs'

const SUMMONER = fileURLToPath(new URL('../../docs/critcrafter/fixtures/pathbuilder-exports/summoner-eidolon-level5.json', import.meta.url))

let APP, browser
before(async () => { ({ APP } = await servers()); browser = await launchBrowser() })
after(() => browser?.close())

test('Eidolon type and Evolution feats show Close only, and are not steps of the walk', async () => {
  const page = await (await browser.newContext({ viewport: { width: 1500, height: 950 } })).newPage()
  page.setDefaultTimeout(30000)
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(APP + '/projects/critcrafter/edit')
  await page.getByRole('button', { name: 'Import from Pathbuilder' }).first().click()
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: /choose its JSON file/i }).click()])
  await chooser.setFiles(SUMMONER)
  await page.getByText(/From the import/).first().waitFor({ timeout: 120000 })
  await page.getByRole('tab', { name: /Pets/ }).click()

  const dialog = page.getByRole('dialog')
  for (const [label, text] of [['Eidolon type', 'is a choice of your plan'], ['Evolution feats', 'are class feats']]) {
    const row = page.getByRole('button', { name: new RegExp(label) }).last()
    if (!await row.isVisible()) await page.getByRole('button', { name: /Choices/ }).first().click()
    await row.click()
    await dialog.getByText(text).waitFor()
    assert.deepEqual(await dialog.getByRole('button').evaluateAll((all) => all.map((b) => b.getAttribute('aria-label') || b.textContent.trim())), ['Close'], label)
    assert.doesNotMatch(await dialog.innerText(), /unfinished|at this level|^\s*·/m, label)
    await audit(page, `the ${label} step`)
    if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT.replace('.png', `-${label.split(' ')[0]}.png`) })
    await dialog.getByRole('button', { name: 'Close' }).click()
    await dialog.waitFor({ state: 'detached' })
  }

  // A real choice on the same level walks past them.
  const form = page.getByRole('button', { name: /Primary attack/ }).last()
  if (!await form.isVisible()) await page.getByRole('button', { name: /Choices/ }).first().click()
  await form.click()
  for (let i = 0; i < 12; i++) {
    assert.doesNotMatch(await dialog.innerText(), /is a choice of your plan|are class feats/)
    const forward = dialog.getByRole('button', { name: 'Forward' })
    if (!await forward.count() || await forward.isDisabled()) break
    await forward.click()
  }
  assert.deepEqual(errors, [])
})
