/**
 * CritCrafter files: exported from one browser, opened in another.
 * Needs the app only (e2e/critcrafter-editor/README.md, step 2); nobody signs in.
 */
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const APP = process.env.E2E_APP_URL || 'http://localhost:9051'
const EDIT = '/projects/critcrafter/edit'
const ONE = /\/edit\/[0-9a-f-]{36}$/

let browser
before(async () => { browser = await chromium.launch() })
after(() => browser.close())

const errors = []
async function computer() {
  const context = await browser.newContext({ viewport: { width: 1500, height: 950 } })
  const page = await context.newPage()
  page.setDefaultTimeout(20000)
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(APP + EDIT)
  return { context, page }
}
const button = (p, name) => p.getByRole('button', { name, exact: typeof name === 'string' }).first()
const sheet = async (p) => { await button(p, /Armor class/i).waitFor(); return (await p.locator('.ep-hero').first().innerText()).replace(/\s+/g, ' ') }
async function choose(p, file, text) {
  const [chooser] = await Promise.all([p.waitForEvent('filechooser'), button(p, 'Import from disk').click()])
  await chooser.setFiles(file ?? { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(text) })
}
async function saveAs(p, name) {
  await p.getByRole('dialog').getByLabel('Name').fill(name)
  await p.getByRole('button', { name: /Save in this browser/ }).click()
  await p.waitForURL(ONE)
  await p.getByRole('dialog').waitFor({ state: 'detached' })
}

test('the Pathbuilder JSON export lists what that format loses, then downloads it', async () => {
  const { context, page: p } = await computer()
  await button(p, 'New character').click()
  await sheet(p)
  await button(p, /^Class/).click()
  await p.getByRole('dialog').getByRole('option', { name: /^Summoner/ }).first().click()
  await p.getByRole('dialog').getByRole('button', { name: 'Accept' }).click()
  await p.getByRole('dialog').waitFor({ state: 'detached' })
  await p.keyboard.press('Control+s')
  await saveAs(p, 'Ezren')
  await p.goto(APP + EDIT)
  await button(p, 'Ezren: more actions').click()
  await p.getByRole('menuitem', { name: /Export/ }).click()
  const dialog = p.getByRole('dialog')
  await dialog.getByRole('radio', { name: 'Pathbuilder JSON' }).click()
  await dialog.getByText(/^Left out/).waitFor()
  await dialog.getByText('Eidolon', { exact: true }).waitFor()
  await dialog.getByText('1 left out or simplified').waitFor()
  if (process.env.E2E_SHOT) await p.screenshot({ path: process.env.E2E_SHOT })
  const [download] = await Promise.all([p.waitForEvent('download'), dialog.getByRole('button', { name: 'Export' }).click()])
  assert.equal(download.suggestedFilename(), 'Ezren.pathbuilder.json')
  const file = JSON.parse(readFileSync(await download.path(), 'utf8'))
  assert.deepEqual([file.success, file.build.class, file.build.name], [true, 'Summoner', 'Ezren'])
  await context.close()
})

test('a character exported here opens in another browser with the same numbers', async () => {
  const here = await computer()
  let p = here.page
  await button(p, 'New character').click()
  await sheet(p)
  await button(p, /^Class/).click()
  await p.getByRole('dialog').getByRole('option', { name: /^Fighter/ }).first().click()
  await p.getByRole('dialog').getByRole('button', { name: 'Accept' }).click()
  await p.getByRole('dialog').waitFor({ state: 'detached' })
  await p.keyboard.press('Control+s')
  await saveAs(p, 'Brakka')
  const was = await sheet(p)
  await p.goto(APP + EDIT)
  await button(p, 'Brakka: more actions').click()
  await p.getByRole('menuitem', { name: /Export/ }).click()
  const [download] = await Promise.all([p.waitForEvent('download'), p.getByRole('dialog').getByRole('button', { name: 'Export' }).click()])
  assert.equal(download.suggestedFilename(), 'Brakka.critcrafter.json')
  const text = readFileSync(await download.path(), 'utf8')
  await here.context.close()

  const there = await computer()
  p = there.page
  await choose(p, null, text)
  await saveAs(p, 'Brakka')
  assert.equal(await sheet(p), was)
  await p.reload()
  assert.equal(await sheet(p), was)

  // The same file again: it is already here, and can replace it.
  await p.goto(APP + EDIT)
  await choose(p, null, text)
  await p.getByRole('button', { name: 'Replace mine' }).click()
  await p.getByText('Replaced “Brakka”').waitFor()
  assert.equal(await sheet(p), was)

  await p.goto(APP + EDIT)
  for (const [bad, message] of [[text.slice(0, 100), /damaged/], ['{"a":1}', /isn't a CritCrafter/], [text.replace('"schemaVersion": 1', '"schemaVersion": 9'), /newer version/]]) {
    await choose(p, null, bad)
    await p.getByText(message).waitFor()
  }
  await there.context.close()
  assert.deepEqual(errors, [])
})

test('a backup restores into this browser, and a clash keeps both', async () => {
  const { context, page: p } = await computer()
  await button(p, 'New character').click()
  await sheet(p)
  await p.keyboard.press('Control+s')
  await saveAs(p, 'Brakka')
  await p.goto(APP + EDIT)
  const [download] = await Promise.all([p.waitForEvent('download'), button(p, 'Back up all characters').click()])
  const backup = JSON.parse(readFileSync(await download.path(), 'utf8'))
  assert.equal(backup.format, 'critcrafter-backup')
  backup.characters[0].character.choices.level = 4
  backup.folders = ['Vaults']
  await choose(p, null, JSON.stringify(backup))
  const dialog = p.getByRole('dialog', { name: 'Restore a backup' })
  await dialog.getByText('Different from yours').waitFor()
  await dialog.getByRole('button', { name: 'Restore 1' }).click()
  await p.getByText('Restored 1 character').waitFor()
  await p.reload()
  await p.locator('tr[data-row]', { hasText: 'Brakka (2)' }).getByText('Level 4').waitFor()
  assert.equal(await p.locator('tr[data-row]').count(), 2)
  await button(p, /^Vaults, 0/).waitFor()
  await context.close()
  assert.deepEqual(errors, [])
})

test('a Pathbuilder export is read, its report says what differs, and the save waits for it', async () => {
  const { context, page: p } = await computer()
  const anya = fileURLToPath(new URL('../../docs/critcrafter/fixtures/pathbuilder-exports/anya.json', import.meta.url))
  await button(p, 'Import from Pathbuilder').click()
  const [chooser] = await Promise.all([p.waitForEvent('filechooser'), p.getByRole('button', { name: /choose its JSON file/i }).click()])
  await chooser.setFiles(anya)
  const report = p.locator('.im-report')
  await report.waitFor({ timeout: 60000 })
  // What the report is for: the numbers that differ, and the picks Pathbuilder left open.
  await report.getByText('Numbers that differ').waitFor()
  await report.getByText('Armor Class').first().waitFor()
  await report.getByText('Not chosen').first().waitFor()
  // Saving waits for the import to be settled.
  await p.getByRole('button', { name: /finish the import to save/i }).waitFor()
  await p.getByRole('button', { name: /Accept all/ }).click()
  await p.getByRole('button', { name: /Finish import \(\d+ left\)/ }).waitFor()
  await context.close()
  assert.deepEqual(errors, [])
})
