/**
 * Characters kept in the cloud, from one browser to another, against the Auth and Firestore emulators with the repo's
 * firestore.rules. Never touches production Firebase. Run with `npm run test:critcrafter-editor`.
 */
import test, { after, before, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { audit } from './axe.mjs'
import { launchBrowser, PROJECT, servers, createAccount, queryAccounts, wipeEmulators, wipeFirestore } from './harness.mjs'

const EDIT = '/projects/critcrafter/edit'
const ONE = /\/edit\/[0-9a-f-]{36}$/
const EMAIL = 'robin@example.com'
const PW = 'correct horse battery'

let APP, AUTH, FIRESTORE, browser, contexts, errors
before(async () => { ({ APP, AUTH, FIRESTORE } = await servers()); browser = await launchBrowser() })
after(() => browser?.close())
beforeEach(async () => {
  await wipeEmulators(AUTH, FIRESTORE)
  await createAccount(AUTH, EMAIL, PW)
  contexts = []
  errors = []
})
afterEach(async () => { for (const c of contexts) await c.close(); assert.deepEqual(errors, []) })

/** A browser of its own, as another computer is: nothing of the others' is in it. */
async function computer() {
  const context = await browser.newContext({ viewport: { width: 1500, height: 950 } })
  contexts.push(context)
  const page = await context.newPage()
  page.setDefaultTimeout(20000)
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(APP + EDIT)
  return page
}
const button = (p, name) => p.getByRole('button', { name, exact: typeof name === 'string' }).first()
const row = (p, name) => p.locator('tr[data-row]', { hasText: name })
const sheet = async (p) => { await button(p, /Armor class/i).waitFor(); return (await p.locator('.ep-hero').first().innerText()).replace(/\s+/g, ' ') }
const settled = (p) => p.getByRole('button', { name: /^Save\. Autosave is on\. Saved to the cloud/ }).waitFor()
async function signIn(p) {
  await button(p, 'Sign in').click()
  await fillSignIn(p)
}
async function fillSignIn(p) {
  const dialog = p.getByRole('dialog').last()
  await dialog.getByLabel('Email').fill(EMAIL)
  await dialog.getByLabel('Password', { exact: true }).fill(PW)
  await dialog.locator('button[type=submit]', { hasText: 'Sign in' }).click()
  await p.getByRole('button', { name: 'Account', exact: true }).waitFor()
}
async function damage(p, n) {
  await button(p, /Hit points/i).click()
  await p.getByRole('dialog').getByText('Hit points').first().waitFor()
  await p.keyboard.type(String(n)); await p.keyboard.press('Enter')
  await p.getByRole('dialog').waitFor({ state: 'detached' })
}
async function pickClass(p, name) {
  await button(p, /^Class/).click()
  await p.getByRole('dialog').getByRole('option', { name: new RegExp(`^${name}`) }).first().click()
  await p.getByRole('dialog').getByRole('button', { name: 'Accept' }).click()
  // The picker itself: a save the pick sets off may already have something to ask.
  await p.getByRole('button', { name: 'Accept' }).waitFor({ state: 'detached' })
}
/** What the emulator holds under the account, read past the rules. */
async function documents(path) {
  const [user] = await queryAccounts(AUTH)
  const res = await fetch(`${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/critcrafterOwners/${user.localId}/${path}`, { headers: { Authorization: 'Bearer owner' } })
  return (await res.json()).documents ?? []
}

test('a character saved to the cloud autosaves, and opens on another computer with its folder and table state', async () => {
  const first = await computer()
  await signIn(first)
  await button(first, 'New character').click()
  await sheet(first)
  await first.keyboard.press('Control+s')
  await first.getByRole('dialog').getByLabel('Name').fill('Brakka')
  await first.getByRole('button', { name: /Save to cloud/ }).click()
  await first.waitForURL(ONE)
  await first.getByRole('dialog').waitFor({ state: 'detached' })
  await pickClass(first, 'Fighter')
  await damage(first, 4)
  await settled(first)
  const was = await sheet(first)
  assert.match(was, / 6 \/ 10/)
  await button(first, 'Library').click()
  await button(first, 'Brakka: more actions').click()
  await first.getByRole('menuitem', { name: 'Move to folder…' }).click()
  await first.getByRole('dialog').getByLabel('New folder').fill('Vaults')
  await first.getByRole('dialog').getByRole('button', { name: 'Create' }).click()
  await button(first, /^Vaults, 1/).waitFor()
  assert.equal((await documents('characters')).length, 1)
  const address = `${APP}${EDIT}/${(await documents('characters'))[0].name.split('/').pop()}`

  const second = await computer()
  await second.getByText('No characters yet').waitFor()
  await signIn(second)
  await row(second, 'Brakka').getByText('Fighter 1').waitFor()
  await row(second, 'Brakka').getByText('Vaults').waitFor()
  await row(second, 'Brakka').getByText('Cloud').waitFor()
  await row(second, 'Brakka').click()
  assert.equal(await sheet(second), was)
  // Its own address, from a cold start: the list is waited for, not given up on.
  await second.reload()
  assert.equal(await sheet(second), was)
  assert.equal(second.url(), address)
  await damage(second, 1)
  await settled(second)
  const now = await sheet(second)
  await first.reload()
  await row(first, 'Brakka').click()
  await sheet(first)
  await first.waitForFunction((hp) => document.querySelector('.ep-hero').innerText.replace(/\s+/g, ' ').includes(hp), ' 5 / 10')
  assert.equal(await sheet(first), now)
  // Nothing of it was kept in the browser.
  assert.equal(await second.evaluate(async () => (await indexedDB.databases()).some((d) => d.name === 'critcrafter-characters') ? new Promise((resolve) => {
    const opening = indexedDB.open('critcrafter-characters', 1)
    opening.onsuccess = () => { const r = opening.result.transaction('entries').objectStore('entries').count(); r.onsuccess = () => { opening.result.close(); resolve(r.result) } }
  }) : 0), 0)
})

test('a full account says so, and the character is still there to save', async () => {
  const page = await computer()
  await signIn(page)
  const [user] = await queryAccounts(AUTH)
  await fetch(`${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/critcrafterOwners/${user.localId}`, {
    method: 'PATCH', headers: { Authorization: 'Bearer owner' }, body: JSON.stringify({ fields: { count: { integerValue: '100' }, last: { stringValue: 'seed' } } }),
  })
  await button(page, 'New character').click()
  await sheet(page)
  await pickClass(page, 'Fighter')
  await page.keyboard.press('Control+s')
  await page.getByRole('dialog').getByLabel('Name').fill('Brakka')
  await page.getByRole('button', { name: /Save to cloud/ }).click()
  await page.getByRole('alert').filter({ hasText: 'holds 100 characters' }).waitFor()
  await page.getByRole('button', { name: /Save in this browser/ }).click()
  await page.waitForURL(ONE)
  await page.getByRole('button', { name: /^Save\. Autosave is on\. Saved in this browser/ }).waitFor()
})

/** A new character, saved to the cloud or in the browser, with a class picked. Resolves to its address. */
async function make(p, name, where) {
  await button(p, 'New character').click()
  await sheet(p)
  await p.keyboard.press('Control+s')
  await p.getByRole('dialog').getByLabel('Name').fill(name)
  await p.getByRole('button', { name: where }).click()
  await p.waitForURL(ONE)
  await p.getByRole('dialog').waitFor({ state: 'detached' })
  await pickClass(p, 'Fighter')
  return p.url()
}
const classes = async () => (await documents('characters')).map((d) => JSON.parse(d.fields.json.stringValue).choices.slots.find((s) => s.id === 'class')?.value.name)
/** Wait for the cloud to hold characters of these classes: the button reads as saved while a save is still on its way. */
async function holds(...expected) {
  let got
  for (const end = Date.now() + 30000; Date.now() < end; await new Promise((r) => setTimeout(r, 200))) {
    got = (await classes()).sort()
    if (got.join() === [...expected].sort().join()) return
  }
  assert.deepEqual(got, expected.sort())
}
const failed = (p, why) => p.getByRole('button', { name: new RegExp(`^Save\\. Couldn't save to the cloud\\. ${why}`) }).waitFor({ timeout: 60000 })
/** How many characters are kept in this browser. */
const inBrowser = (p) => p.evaluate(() => new Promise((resolve, reject) => {
  const opening = indexedDB.open('critcrafter-characters', 1)
  opening.onupgradeneeded = () => { for (const s of ['entries', 'documents', 'tables']) opening.result.createObjectStore(s) }
  opening.onerror = () => reject(opening.error)
  opening.onsuccess = () => { const r = opening.result.transaction('entries').objectStore('entries').count(); r.onsuccess = () => { opening.result.close(); resolve(r.result) } }
}))

test('a save with no connection turns the button red, offers the ways out, and goes through on reconnecting', async () => {
  const page = await computer()
  await signIn(page)
  await make(page, 'Brakka', /Save to cloud/)
  await settled(page)
  await page.context().setOffline(true)
  await pickClass(page, 'Wizard')
  await failed(page, "You're offline")
  await page.locator('.lp-savebtn--failed').waitFor()
  await button(page, 'Save options').click()
  await page.getByRole('menuitem', { name: 'Retry' }).waitFor()
  await page.getByRole('menuitem', { name: 'Save a copy in this browser' }).waitFor()
  await page.keyboard.press('Escape')
  await holds('Fighter')
  await page.context().setOffline(false)
  await settled(page)
  await holds('Wizard')
})

test('a cloud that stops answering is tried again, and a copy can be saved in this browser instead', async () => {
  const page = await computer()
  await signIn(page)
  await make(page, 'Brakka', /Save to cloud/)
  await settled(page)
  const cloud = (url) => url.href.startsWith(FIRESTORE)
  await page.route(cloud, (route) => route.abort())
  await pickClass(page, 'Wizard')
  await failed(page, "The cloud didn't answer")
  await page.unroute(cloud)
  await page.getByRole('button', { name: /^Save\. Autosave is on\. Saved to the cloud/ }).waitFor({ timeout: 60000 })
  await holds('Wizard')

  await page.route(cloud, (route) => route.abort())
  await pickClass(page, 'Rogue')
  await failed(page, "The cloud didn't answer")
  await button(page, 'Save options').click()
  await page.getByRole('menuitem', { name: 'Save a copy in this browser' }).click()
  await page.getByRole('button', { name: /^Save\. Autosave is on\. Saved in this browser/ }).waitFor()
  assert.equal(await inBrowser(page), 1)
  await holds('Wizard')
})

test('a character changed on another computer asks before anything is replaced', async () => {
  const first = await computer()
  await signIn(first)
  const address = await make(first, 'Brakka', /Save to cloud/)
  await settled(first)
  const second = await computer()
  await signIn(second)
  await row(second, 'Brakka').click()
  await sheet(second)
  await pickClass(second, 'Wizard')
  await holds('Wizard')

  await pickClass(first, 'Rogue')
  const asked = first.getByRole('dialog', { name: 'Changed somewhere else' })
  await asked.getByRole('button', { name: 'Cancel' }).click()
  await asked.waitFor({ state: 'detached' })
  await holds('Wizard')
  await first.keyboard.press('Control+s')
  await asked.getByRole('button', { name: 'Save as copy' }).click()
  await first.waitForURL((url) => url.href !== address && ONE.test(url.pathname))
  await settled(first)
  await holds('Rogue', 'Wizard')

  await pickClass(second, 'Cleric')
  await holds('Cleric', 'Rogue')
  await button(first, 'Library').click()
  await first.locator('tr[data-row]', { hasText: /Brakka(?! \()/ }).click()
  await sheet(first)
  await pickClass(second, 'Bard')
  await holds('Bard', 'Rogue')
  await pickClass(first, 'Fighter')
  await asked.getByRole('button', { name: 'Overwrite' }).click()
  await settled(first)
  await holds('Fighter', 'Rogue')
})

test('characters move to the cloud and back with their table state, stay listed signed out, and signing out asks about unsaved changes', async () => {
  const page = await computer()
  await make(page, 'Brakka', /Save in this browser/)
  await damage(page, 4)
  const was = await sheet(page)
  await button(page, 'Library').click()
  await make(page, 'Pip', /Save in this browser/)
  await button(page, 'Library').click()
  await signIn(page)
  await button(page, 'Brakka: more actions').click()
  await page.getByRole('menuitem', { name: 'Move to cloud' }).click()
  await row(page, 'Brakka').getByText('Cloud').waitFor()
  assert.deepEqual([(await documents('characters')).length, await inBrowser(page)], [1, 1])

  await page.getByRole('checkbox', { name: 'Select all' }).click()
  await button(page, 'Move to cloud').click()
  await row(page, 'Pip').getByText('Cloud').waitFor()
  assert.deepEqual([(await documents('characters')).length, await inBrowser(page)], [2, 0])
  await row(page, 'Brakka').click()
  assert.equal(await sheet(page), was)

  // Signed out, from a cold start: both are listed from what was kept of them.
  await button(page, 'Library').click()
  await button(page, 'Account').click()
  await page.getByText('Sign out').click()
  await button(page, 'Sign in').waitFor()
  await page.reload()
  for (const name of ['Brakka', 'Pip']) await row(page, name).getByRole('button', { name: 'Sign in to open' }).waitFor()
  await row(page, 'Brakka').getByText('Fighter 1').waitFor()

  await signIn(page)
  await page.getByRole('checkbox', { name: 'Select all' }).click()
  await button(page, 'Move to this browser').click()
  await row(page, 'Pip').getByText('This browser').waitFor()
  await row(page, 'Brakka').getByText('This browser').waitFor()
  assert.deepEqual([(await documents('characters')).length, await inBrowser(page)], [0, 2])
  await row(page, 'Brakka').click()
  assert.equal(await sheet(page), was)

  // A change that isn't in the cloud, in a tab that isn't on screen.
  await button(page, 'Library').click()
  await button(page, 'Brakka: more actions').click()
  await page.getByRole('menuitem', { name: 'Move to cloud' }).click()
  await row(page, 'Brakka').getByText('Cloud').waitFor()
  await row(page, 'Brakka').click()
  await sheet(page)
  await button(page, 'Save options').click()
  await page.getByRole('menuitemcheckbox', { name: 'Autosave' }).click()
  await page.keyboard.press('Escape')
  await pickClass(page, 'Wizard')
  await button(page, 'Library').click()
  await button(page, 'Account').click()
  await page.getByText('Sign out').click()
  const asked = page.getByRole('dialog', { name: 'Sign out' })
  await asked.getByText('Save “Brakka” before signing out?').waitFor()
  await asked.getByRole('button', { name: 'Save and sign out' }).click()
  await button(page, 'Sign in').waitFor()
  await holds('Wizard')
})

test('a cloud character has a link that shows it read-only without an account, until the link is replaced or the character leaves the cloud', async () => {
  const owner = await computer()
  await make(owner, 'Brakka', /Save in this browser/)
  await button(owner, 'Save options').click()
  await owner.getByRole('menuitem', { name: 'Viewer link…' }).click()
  const dialog = owner.getByRole('dialog', { name: 'Viewer link' })
  await dialog.getByText('Only characters in the cloud have a viewer link.').waitFor()
  await dialog.getByRole('button', { name: 'Sign in and move to cloud' }).click()
  await fillSignIn(owner)
  const address = await dialog.getByLabel('Viewer link').inputValue()
  assert.match(address, /\/projects\/critcrafter\/view\/[0-9a-f]{40}$/)
  await dialog.getByRole('button', { name: 'Close' }).click()
  await damage(owner, 4)
  await settled(owner)

  const visitor = await computer()
  await visitor.goto(address)
  const seen = await sheet(visitor)
  await visitor.getByText('Read-only').first().waitFor()
  await button(visitor, 'Save a copy').waitFor()
  assert.equal(await visitor.getByRole('button', { name: /^(Ancestry|Heritage|Background)$/ }).count(), 0)
  for (const name of [/^Save\./, 'Level up', 'Level down']) assert.equal(await visitor.getByRole('button', { name }).count(), 0, String(name))
  // The owner's numbers, with table state of the visitor's own that isn't kept.
  assert.match(seen, / 10 \/ 10/)
  assert.equal(seen.replace(' 10 / 10', ' 6 / 10'), await sheet(owner))
  await damage(visitor, 2)
  assert.match(await sheet(visitor), / 8 \/ 10/)
  await visitor.reload()
  assert.match(await sheet(visitor), / 10 \/ 10/)

  // The owner's own link opens the character for editing.
  await owner.goto(address)
  await owner.waitForURL(ONE)

  await button(owner, 'Save options').click()
  await owner.getByRole('menuitem', { name: 'Viewer link…' }).click()
  await dialog.getByRole('button', { name: 'New link…' }).click()
  await owner.getByRole('button', { name: 'Replace link' }).click()
  await owner.getByRole('alert').filter({ hasText: 'The old one no longer works.' }).waitFor()
  const next = await dialog.getByLabel('Viewer link').inputValue()
  assert.notEqual(next, address)
  await dialog.getByRole('button', { name: 'Close' }).click()
  await visitor.reload()
  await visitor.getByText("This link doesn't work").waitFor()
  await visitor.goto(next)
  await sheet(visitor)

  await button(owner, 'Library').click()
  await button(owner, 'Brakka: more actions').click()
  await owner.getByRole('menuitem', { name: 'Move to this browser' }).click()
  await row(owner, 'Brakka').getByText('This browser').waitFor()
  await visitor.reload()
  await visitor.getByText("This link doesn't work").waitFor()
})


/** Every document the emulator holds under this path, with when it was last written, read past the rules. */
const stored = async (path) => (await (await fetch(`${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/${path}`, { headers: { Authorization: 'Bearer owner' } })).json()).documents ?? []
const everything = async () => JSON.stringify([await stored('critcrafterShares'), await documents('characters'), await documents('characterMeta'), await documents('tables')])
const slots = (p, used) => p.getByRole('button', { name: new RegExp(`^slots: ${used} of \\d+ used`) }).first()

/** The owner, signed in, with a wizard in the cloud: their page and the character's viewer link. */
async function sharedWizard() {
  const owner = await computer()
  await signIn(owner)
  await button(owner, 'New character').click()
  await sheet(owner)
  await pickClass(owner, 'Wizard')
  await owner.keyboard.press('Control+s')
  await owner.getByRole('dialog').getByLabel('Name').fill('Ezren')
  await owner.getByRole('button', { name: /Save to cloud/ }).click()
  await owner.waitForURL(ONE)
  await owner.getByRole('dialog').waitFor({ state: 'detached' })
  await settled(owner)
  await button(owner, 'Save options').click()
  await owner.getByRole('menuitem', { name: 'Viewer link…' }).click()
  const address = await owner.getByRole('dialog').getByLabel('Viewer link').inputValue()
  await owner.getByRole('dialog').getByRole('button', { name: 'Close' }).click()
  return { owner, address }
}

test('a visitor plays with a shared character, changes nothing of the original, and saves a copy', async () => {
  const { address } = await sharedWizard()
  const was = await everything()

  const visitor = await computer()
  await visitor.goto(address)
  const full = await sheet(visitor)
  await audit(visitor, 'the shared view') // #808: the viewer link signed out is one of the screens checked
  await damage(visitor, 2)
  await button(visitor, 'Add condition').click()
  await visitor.getByRole('dialog').getByLabel('Search conditions').fill('frightened 1')
  await visitor.keyboard.press('Enter')
  await visitor.getByRole('dialog').waitFor({ state: 'detached' })
  await visitor.getByRole('button', { name: 'Remove all conditions' }).waitFor()
  await visitor.getByRole('tab', { name: 'Spells' }).click()
  await slots(visitor, 0).click()
  await slots(visitor, 1).waitFor()
  await button(visitor, '8 h').click()
  await slots(visitor, 0).waitFor()
  await slots(visitor, 0).click()
  assert.equal(await visitor.getByRole('button', { name: 'Edit spells' }).count(), 0)
  assert.equal(await everything(), was, 'the owner\'s data is as it was')

  // Closing the tab drops it all.
  await button(visitor, 'Close Ezren').click()
  await visitor.goto(address)
  assert.equal(await sheet(visitor), full)
  await visitor.getByRole('tab', { name: 'Spells' }).click()
  await slots(visitor, 0).waitFor()

  // A copy in this browser: a new character, with none of the table state, and the visitor's own to change.
  await damage(visitor, 2)
  await button(visitor, 'Save a copy').click()
  await visitor.getByRole('button', { name: /Save in this browser/ }).click()
  await visitor.waitForURL(ONE)
  await button(visitor, 'Level up').waitFor()
  assert.equal(await sheet(visitor), full)
  await button(visitor, 'Library').click()
  await row(visitor, 'Ezren').getByText('This browser').waitFor()

  // A copy in the cloud, signing in on the way.
  const other = await computer()
  await other.goto(address)
  await sheet(other)
  await button(other, 'Save a copy').click()
  await other.getByRole('dialog').getByLabel('Name').fill('Ezren again')
  await other.getByRole('button', { name: /Save to cloud/ }).click()
  // The same account here, so this is its own link: it opens for editing, and no copy is made.
  await fillSignIn(other)
  await other.getByRole('alert').filter({ hasText: 'This is your character' }).waitFor()
  await other.waitForURL(ONE)
  await settled(other)
  assert.equal((await documents('characters')).length, 1)
  assert.equal(await everything(), was)
})

test('at phone width a viewer link says it needs a desktop browser, to a visitor and to its owner', async () => {
  const { owner, address } = await sharedWizard()
  const says = (p) => p.getByText('This link needs a desktop browser')
  const visitor = await computer()
  await visitor.setViewportSize({ width: 390, height: 844 })
  await visitor.goto(address)
  await says(visitor).waitFor()
  assert.equal(await visitor.getByRole('button').count(), 0, 'nothing of the editor')
  assert.equal(await visitor.getByRole('tab').count(), 0)
  await audit(visitor, 'a viewer link on a phone')

  await owner.setViewportSize({ width: 390, height: 844 })
  await owner.goto(address)
  await says(owner).waitFor()
  assert.equal(owner.url(), address)

  // With the room of a desktop the character is there, without reading the link again.
  await visitor.setViewportSize({ width: 1500, height: 950 })
  await sheet(visitor)
  assert.equal(await says(visitor).count(), 0)
})

test('another account saves a copy to its own cloud, signing in on the way', async () => {
  const { address } = await sharedWizard()
  const was = await everything()
  await createAccount(AUTH, 'sam@example.com', PW)
  const visitor = await computer()
  await visitor.goto(address)
  await sheet(visitor)
  await button(visitor, 'Save a copy').click()
  await visitor.getByRole('dialog').getByLabel('Name').fill('Sam’s Ezren')
  await visitor.getByRole('button', { name: /Save to cloud/ }).click()
  const dialog = visitor.getByRole('dialog').last()
  await dialog.getByLabel('Email').fill('sam@example.com')
  await dialog.getByLabel('Password', { exact: true }).fill(PW)
  await dialog.locator('button[type=submit]', { hasText: 'Sign in' }).click()
  await visitor.waitForURL(ONE)
  await settled(visitor)
  assert.equal((await stored('critcrafterShares')).length, 2)
  assert.equal(await everything().then((now) => JSON.parse(now)[1].length), JSON.parse(was)[1].length)
})

test('a dead link, a newer format and no connection are full pages with a way to the Library', async () => {
  const { address } = await sharedWizard()
  const visitor = await computer()
  const leave = async () => {
    await button(visitor, 'Go to my Library').click()
    await visitor.waitForURL(APP + EDIT)
    await button(visitor, 'New character').waitFor()
  }
  await visitor.goto(`${APP}/projects/critcrafter/view/${'0'.repeat(40)}`)
  await visitor.getByText("This link doesn't work").waitFor()
  await leave()

  // No connection to the cloud, with the app itself loaded.
  await visitor.route((url) => url.host === new URL(FIRESTORE).host, (route) => route.abort('internetdisconnected'))
  await visitor.goto(address)
  await visitor.getByText("Couldn't load this character").waitFor({ timeout: 60000 })
  await button(visitor, 'Try again').waitFor()
  await leave()
  await visitor.unrouteAll({ behavior: 'ignoreErrors' })

  const [share] = await stored('critcrafterShares')
  const json = JSON.stringify({ ...JSON.parse(share.fields.json.stringValue), schemaVersion: 999 })
  await fetch(`${FIRESTORE}/v1/${share.name}`, { method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: { json: { stringValue: json } } }) })
  await visitor.goto(address)
  await visitor.getByText('Reload to see this character').waitFor()
  await button(visitor, 'Reload').waitFor()
  await leave()
})

test('the whole library is backed up, and restored on another computer without replacing anything', async () => {
  const first = await computer()
  const save = async (name, where) => {
    await button(first, 'New character').click()
    await sheet(first)
    await first.keyboard.press('Control+s')
    await first.getByRole('dialog').getByLabel('Name').fill(name)
    await first.getByRole('button', { name: where }).click()
    await first.waitForURL(ONE)
    await first.getByRole('dialog').waitFor({ state: 'detached' })
    await button(first, 'Library').click()
  }
  await signIn(first)
  await save('Brakka', /Save to cloud/)
  await save('Pip', /Save in this browser/)
  const backUp = async (act) => {
    const [download] = await Promise.all([first.waitForEvent('download'), act()])
    assert.match(download.suggestedFilename(), /^CritCrafter backup \d{4}-\d\d-\d\d\.json$/)
    return { text: readFileSync(await download.path(), 'utf8'), names: JSON.parse(readFileSync(await download.path(), 'utf8')).characters.map((c) => c.character.meta.name).sort() }
  }
  const ask = first.getByRole('dialog', { name: 'Back up all characters' })
  await button(first, 'Account').click()
  await first.getByRole('menuitem', { name: 'Sign out' }).click()
  await button(first, 'Sign in').waitFor()
  await button(first, 'Back up all characters').click()
  await ask.getByText('1 in the cloud would be missing').waitFor()
  await ask.getByRole('button', { name: 'Cancel' }).click()
  await ask.waitFor({ state: 'detached' })
  await button(first, 'Back up all characters').click()
  assert.deepEqual((await backUp(() => ask.getByRole('button', { name: 'Back up 1' }).click())).names, ['Pip'])
  await button(first, 'Back up all characters').click()
  await ask.getByRole('button', { name: 'Sign in' }).click()
  const whole = await backUp(() => fillSignIn(first))
  assert.deepEqual(whole.names, ['Brakka', 'Pip'])

  await wipeFirestore(FIRESTORE)
  const second = await computer()
  await second.getByText('No characters yet').waitFor()
  await signIn(second)
  const open = async () => {
    const [chooser] = await Promise.all([second.waitForEvent('filechooser'), button(second, 'Import from disk').click()])
    await chooser.setFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(whole.text) })
    return second.getByRole('dialog', { name: 'Restore a backup' })
  }
  let dialog = await open()
  await dialog.getByRole('button', { name: 'To the cloud' }).click()
  await dialog.getByRole('button', { name: 'Restore 2' }).click()
  await dialog.waitFor({ state: 'detached' })
  await row(second, 'Brakka').getByText('Cloud').waitFor()
  await row(second, 'Pip').getByText('Cloud').waitFor()
  assert.equal((await documents('characters')).length, 2)
  dialog = await open()
  await dialog.getByText('Skipped, same as yours').waitFor()
  assert.equal(await dialog.getByRole('button', { name: 'Restore', exact: true }).isDisabled(), true)
})

test('signed out, deleting a folder says up front that the cloud character and the folder stay (#1056)', async () => {
  const page = await computer()
  await signIn(page)
  await make(page, 'Brakka', /Save to cloud/)
  await button(page, 'Library').click()
  await button(page, 'Brakka: more actions').click()
  await page.getByRole('menuitem', { name: 'Move to folder…' }).click()
  await page.getByRole('dialog').getByLabel('New folder').fill('Vaults')
  await page.getByRole('dialog').getByRole('button', { name: 'Create' }).click()
  await button(page, /^Vaults, 1/).waitFor()
  await button(page, 'Account').click()
  await page.getByText('Sign out').click()
  await button(page, 'Sign in').waitFor()

  await button(page, /^Vaults, 1/).hover()
  await button(page, 'Delete the folder Vaults').click()
  const asked = page.getByRole('dialog', { name: 'Delete folder' })
  await asked.getByText('Cloud characters, and so the folder, stay until you sign in. No character is deleted.').waitFor()
  await audit(page, 'the delete folder confirmation, signed out')
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT })
  await asked.getByRole('button', { name: 'Delete folder' }).click()
  await page.getByRole('alert').filter({ hasText: 'Cloud characters stay in “Vaults” until you sign in.' }).waitFor()
  await row(page, 'Brakka').getByText('Vaults').waitFor()
})
