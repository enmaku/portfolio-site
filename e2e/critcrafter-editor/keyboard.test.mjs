/**
 * A character made, levelled, hurt, given a condition and saved with the keyboard alone (#808, spec stories 103–105, #713).
 * Nothing here clicks: every step is Tab, Enter, Space or a documented shortcut, and the page's own focus order is what the test
 * follows. Run with `npm run test:critcrafter-editor`.
 */
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { launchBrowser, servers } from './harness.mjs'

const EDIT = '/projects/critcrafter/edit'
const ONE = /\/edit\/[0-9a-f-]{36}$/

let APP, browser, context, page, errors
before(async () => { ({ APP } = await servers()); browser = await launchBrowser() })
after(() => browser?.close())

/** What the focused control says it is: its name, its words or its placeholder. */
const hero = () => page.locator('.ep-hero').first().innerText().then((t) => t.replace(/\s+/g, ' '))

const focused = (p) => p.evaluate(() => {
  const el = document.activeElement
  if (!el || el === document.body) return ''
  return (el.getAttribute('aria-label') || el.innerText || el.value || el.getAttribute('placeholder') || '').replace(/\s+/g, ' ').trim()
})
/** Tab through the page until a control whose words match has the focus, and say what it was. */
async function tabTo(p, name, limit = 400) {
  const match = typeof name === 'string' ? (seen) => seen.includes(name) : (seen) => name.test(seen)
  for (let i = 0; i < limit; i++) {
    await p.keyboard.press('Tab')
    const seen = await focused(p)
    if (seen && match(seen)) return seen
  }
  throw new Error(`Tab never reached ${name}`)
}

test('create, level up, change HP and conditions, and save with the keyboard alone', async () => {
  context = await browser.newContext({ viewport: { width: 1500, height: 950 } })
  errors = []
  page = await context.newPage()
  page.setDefaultTimeout(20000)
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(APP + EDIT)
  await page.getByText('No characters yet').waitFor()

  await tabTo(page, /New character/)
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: /Armor class/i }).waitFor()

  // A class through the step dialog: its search takes the focus, arrows move down the matches, Enter takes one.
  await tabTo(page, 'Class')
  await page.keyboard.press('Enter')
  await page.getByRole('dialog').getByRole('combobox').waitFor()
  await page.keyboard.type('Fighter')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  await page.getByRole('button', { name: /Armor class/i }).waitFor()

  // Level up: the sheet's own + beside the level.
  await tabTo(page, 'Level up')
  await page.keyboard.press('Enter')
  await page.getByText('Level 2', { exact: true }).first().waitFor()

  // A condition through the picker, whose search field takes the focus.
  await tabTo(page, 'Add condition')
  await page.keyboard.press('Enter')
  const conditions = page.getByRole('dialog', { name: 'Add condition' })
  await conditions.getByLabel('Search conditions').waitFor()
  await page.keyboard.type('frightened')
  await page.keyboard.press('Enter')
  await conditions.waitFor({ state: 'detached' })
  await page.getByRole('button', { name: /Remove Frightened|Lower Frightened/ }).waitFor()

  // Hit points: the keypad takes typed digits, Enter applies.
  const before = await hero()
  await tabTo(page, /Hit points/i)
  await page.keyboard.press('Enter')
  const hp = page.getByRole('dialog', { name: 'Hit points' })
  await hp.waitFor()
  await page.keyboard.type('5')
  await page.keyboard.press('Enter')
  await hp.waitFor({ state: 'detached' })
  assert.notEqual(await hero(), before, 'the number pad changed the hit points on the sheet')

  // Save: Ctrl+S is the spec's shortcut; its dialog names the character and saves in this browser.
  await page.keyboard.press('Control+s')
  await page.getByRole('dialog').getByLabel('Name').waitFor()
  await page.keyboard.type('Kayla')
  await tabTo(page, /Save in this browser/)
  await page.keyboard.press('Enter')
  await page.waitForURL(ONE)
  await page.getByRole('dialog').waitFor({ state: 'detached' })

  assert.match(await hero(), /15\s*\/\s*20/, 'the sheet took the 5 the keypad read')
  await page.goto(APP + EDIT)
  await page.locator('tr[data-row]', { hasText: 'Kayla' }).waitFor()

  await context.close()
  assert.deepEqual(errors, [])
})
