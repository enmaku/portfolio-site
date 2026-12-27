/**
 * Automated WCAG 2.2 level A and AA checks of the editor's main screens (#808, spec testing point 2, #713), with axe-core.
 * The desktop editor is what these screens promise; reflow to phone width is the spec's one accepted exception, and no rule here
 * measures it. Nobody signs in; the shared view is audited beside the cloud tests that open it (cloud.test.mjs).
 * Run with `npm run test:critcrafter-editor`.
 */
import test, { after, before, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { audit } from './axe.mjs'
import { launchBrowser, servers } from './harness.mjs'

const ANYA = fileURLToPath(new URL('../../docs/critcrafter/fixtures/pathbuilder-exports/anya.json', import.meta.url))

const EDIT = '/projects/critcrafter/edit'
const ONE = /\/edit\/[0-9a-f-]{36}$/

let APP, browser, context, page, errors
before(async () => { ({ APP } = await servers()); browser = await launchBrowser() })
after(() => browser?.close())
beforeEach(async () => {
  context = await browser.newContext({ viewport: { width: 1500, height: 950 } })
  errors = []
  page = await context.newPage()
  page.setDefaultTimeout(20000)
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(APP + EDIT)
})
afterEach(async () => { await context.close(); assert.deepEqual(errors, []) })

const button = (p, name) => p.getByRole('button', { name, exact: typeof name === 'string' }).first()
const sheet = async (p) => { await button(p, /Armor class/i).waitFor(); return p }
async function create(name) {
  await button(page, 'New character').click()
  await sheet(page)
  await pickClass('Summoner')
  await page.keyboard.press('Control+s')
  await page.getByRole('dialog').getByLabel('Name').fill(name)
  await page.getByRole('button', { name: /Save in this browser/ }).click()
  await page.waitForURL(ONE)
  await page.getByRole('dialog').waitFor({ state: 'detached' })
}
async function pickClass(name) {
  await button(page, /^Class/).click()
  await page.getByRole('dialog').getByRole('option', { name: new RegExp(`^${name}`) }).first().click()
  await page.getByRole('dialog').getByRole('button', { name: 'Accept' }).click()
  await page.getByRole('dialog').waitFor({ state: 'detached' })
}

test('the Library and the sheet of a character have no WCAG 2.2 AA failures', async () => {
  await page.getByText('No characters yet').waitFor()
  await audit(page, 'an empty Library')
  await create('Anya')
  await audit(page, 'the sheet')
  await page.goto(APP + EDIT)
  await page.locator('tr[data-row]', { hasText: 'Anya' }).waitFor()
  await audit(page, 'the Library with a character in it')
})

test('the step dialog and the pickers have no WCAG 2.2 AA failures', async () => {
  await create('Anya')
  await button(page, /^Class/).click()
  await page.getByRole('dialog').getByRole('option').first().waitFor()
  await audit(page, 'a picker')
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  await button(page, 'Add condition').click()
  await page.getByRole('dialog').first().waitFor()
  await audit(page, 'the condition picker')
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').first().waitFor({ state: 'detached' })
  await page.getByRole('tab', { name: /^Gear/ }).click()
  await button(page, 'Add item').click()
  await page.getByRole('dialog').first().waitFor()
  await audit(page, 'the Gear item picker')
})

test('Spells, Gear and Pets have no WCAG 2.2 AA failures', async () => {
  await create('Anya')
  for (const tab of ['Spells', 'Gear', 'Pets']) {
    await page.getByRole('tab', { name: new RegExp(`^${tab}`) }).click()
    await audit(page, `the ${tab} tab`)
  }
  await page.getByRole('tab', { name: /^Gear/ }).click()
  await button(page, 'Add item').click()
  const picker = page.getByRole('dialog', { name: 'Add an item' })
  await picker.getByRole('option').first().click()
  await picker.getByRole('button', { name: /^(Buy|Add)$/ }).last().click()
  await picker.waitFor({ state: 'detached' })
  await audit(page, 'Gear with an item in it')
})

test('the import report of a Pathbuilder character has no WCAG 2.2 AA failures', async () => {
  await button(page, 'Import from Pathbuilder').click()
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: /choose its JSON file/i }).click()])
  await chooser.setFiles(ANYA)
  await page.getByText(/From the import/).first().waitFor({ timeout: 60000 })
  await audit(page, 'the import report')
})

/** Adds a condition through the picker, as a player does. */
async function addCondition(name) {
  await button(page, 'Add condition').click()
  const dialog = page.getByRole('dialog', { name: 'Add condition' })
  await dialog.getByLabel('Search conditions').fill(name)
  await dialog.getByRole('option', { name: new RegExp(`^${name}`, 'i') }).first().click()
  await dialog.getByRole('button', { name: /^(Apply|Update)$/ }).click()
  await dialog.waitFor({ state: 'detached' })
}

test('condition-coloured numbers, the Settings dialog and variant-rule rows have no WCAG 2.2 AA failures', async () => {
  await create('Anya')
  for (const condition of ['frightened', 'clumsy', 'enfeebled']) await addCondition(condition)
  await audit(page, 'the sheet with conditions')
  await button(page, 'Settings').click()
  const settings = page.getByRole('dialog', { name: 'Settings' })
  await settings.getByRole('switch', { name: 'Free Archetype' }).click()
  await audit(page, 'the Settings dialog')
  await settings.getByRole('button', { name: 'Close' }).click()
  await settings.waitFor({ state: 'detached' })

  // A pick in the variant rule's own slot: its row and its chip are the colours #727 left (#808).
  await button(page, 'Level up').click()
  const archetype = page.locator('[data-plan-row="archetype-2"]').first()
  await archetype.waitFor()
  await archetype.click()
  await page.getByRole('dialog').getByRole('option').first().click()
  await page.getByRole('dialog').getByRole('button', { name: 'Accept' }).click()
  await page.getByRole('dialog').waitFor({ state: 'detached' })

  await page.getByRole('tab', { name: /^Feats/ }).click()
  // The list, not just its colours: the Feats tab once threw on the engine and stayed empty (#808).
  assert.ok(await page.getByRole('group', { name: 'Feats' }).getByRole('button').count(), 'the Feats tab lists the feat it holds')
  await audit(page, 'Feats with a variant rule on')
})
