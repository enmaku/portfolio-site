/** The suite's own guarantees: it says what's missing, and its browser can't leave this machine. */
import test from 'node:test'
import assert from 'node:assert/strict'
import { launchBrowser, servers } from './harness.mjs'

const RUN = /npm run test:critcrafter-editor/

test('without the app or the emulators, the tests say which and how to start them', async () => {
  await assert.rejects(servers({}), (e) => /E2E_APP_URL/.test(e.message) && RUN.test(e.message))
  const nobody = { E2E_APP_URL: 'http://127.0.0.1:1', E2E_AUTH_EMULATOR_HOST: '127.0.0.1:1', E2E_FIRESTORE_EMULATOR_HOST: '127.0.0.1:1' }
  await assert.rejects(servers(nobody), (e) => /Auth emulator isn't running at 127\.0\.0\.1:1/.test(e.message) && RUN.test(e.message))
})

test('the browser can’t reach production Firebase', async () => {
  const browser = await launchBrowser()
  try {
    const page = await browser.newPage()
    for (const url of [
      'https://identitytoolkit.googleapis.com/v1/projects',
      'https://firestore.googleapis.com/',
      'https://enmaku-portfolio-site-default-rtdb.firebaseio.com/.json',
      'https://us-central1-enmaku-portfolio-site.cloudfunctions.net/critcrafterSheet',
    ])
      await assert.rejects(page.goto(url), /ERR_NAME_NOT_RESOLVED/, url)
  } finally {
    await browser.close()
  }
})

// #1060: with the font refused, each icon is its name in words, and "settings" covered the arrow beside it.
test('the app serves its icon font', async () => {
  const { APP } = await servers()
  const browser = await launchBrowser()
  try {
    const page = await browser.newPage()
    await page.goto(`${APP}/projects/critcrafter/edit`)
    await page.locator('.material-icons').first().waitFor()
    assert.equal(await page.evaluate(() => document.fonts.load('24px "Material Icons"').then((faces) => faces.length, () => 0)), 1)
  } finally {
    await browser.close()
  }
})
