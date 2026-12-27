/**
 * Run: node --experimental-test-module-mocks --test src/features/critcrafter/editor/account/account.test.js
 * Only firebase/auth is faked, so the site's shared sign-in module is part of what is tested.
 */
import test, { after, beforeEach, mock } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parse } from '@vue/compiler-dom'
import { faceHead } from './signInFace.js'

for (const [k, v] of Object.entries({ API_KEY: 'k', AUTH_DOMAIN: 'demo.test', DATABASE_URL: 'https://demo-default-rtdb.firebaseio.com', PROJECT_ID: 'demo', APP_ID: '1:1:web:1' })) process.env[`VITE_FIREBASE_${k}`] = v

const fail = (code) => { throw Object.assign(new Error(`Firebase: raw text (${code}).`), { code }) }
const users = new Map() // email -> user
const sent = { confirm: [], reset: [] }
const auth = { currentUser: null }
let tell = () => {}
let hold = null // set to a promise to keep Google's window open
let closed = false // the user closes Google's window
let serverFails = '' // the code deleteAccount fails with
function person(email, provider, verified) {
  return { uid: `u-${email}`, email, displayName: provider === 'google.com' ? 'Robin Example' : null, emailVerified: verified, isAnonymous: false, providerData: [{ providerId: provider }], getIdToken: async () => 'token' }
}
const enter = (u) => { auth.currentUser = u; tell(u); return { user: u } }
mock.module('firebase/auth', {
  namedExports: {
    getAuth: () => auth,
    connectAuthEmulator: () => {},
    GoogleAuthProvider: class {},
    onAuthStateChanged: (_a, cb) => { tell = cb; cb(auth.currentUser); return () => { tell = () => {} } },
    signInWithPopup: async () => { await hold; return enter(person('robin@example.com', 'google.com', true)) },
    createUserWithEmailAndPassword: async (_a, email, password) => {
      if (users.has(email)) fail('auth/email-already-in-use')
      const u = person(email, 'password', false); users.set(email, { u, password }); return enter(u)
    },
    signInWithEmailAndPassword: async (_a, email, password) => {
      if (users.get(email)?.password !== password) fail('auth/invalid-credential')
      return enter(users.get(email).u)
    },
    sendEmailVerification: async (u) => { sent.confirm.push(u.email) },
    sendPasswordResetEmail: async (_a, email) => { if (!users.has(email)) fail('auth/user-not-found'); sent.reset.push(email) },
    reload: async () => {},
    signOut: async () => { auth.currentUser = null; tell(null) },
    EmailAuthProvider: { credential: (email, password) => ({ email, password }) },
    reauthenticateWithPopup: async () => { if (closed) fail('auth/popup-closed-by-user') },
    reauthenticateWithCredential: async (_u, { email, password }) => { if (users.get(email)?.password !== password) fail('auth/invalid-credential') },
  },
})

// What the function deletes is tested against the emulators (account-deletion.test.mjs).
mock.module('../../../account-owner/firebase/deleteAccount.js', { namedExports: { deleteAccountAndData: async () => { if (serverFails) fail(serverFails); auth.currentUser = null } } })

// The cloud itself is tested with the security rules (firestore.rules.test.mjs).
mock.module('../storage/cloudStore.js', { namedExports: { CAP: 100, cloudStore: () => ({ list: async () => [] }) } })

const { acct, startAccount, signInGoogle, signInEmail, signUp, sendReset, sendLink, verified, signOut, askSignOut, askSignIn, closeSurface, startSaveRetry, confirmIdentity, deleteAccount } = await import('./account.js')
const { lib, nav, addEntry, openChar } = await import('../library/library.js')

let stop = () => {}
let notes = []
beforeEach(() => {
  stop()
  auth.currentUser = null; users.clear(); sent.confirm = []; sent.reset = []; hold = null; notes = []; closed = false; serverFails = ''
  nav.notify = (m) => notes.push(m)
  Object.assign(acct, { user: null, open: false, settings: false, why: '', then: null, dlg: null, linkSent: false, ready: false, net: 'ok' })
  Object.assign(lib, { signedIn: false, dirty: false, openId: null, openTabs: [] })
  stop = startAccount()
})
after(() => stop())

/** A cloud action, as the rest of the editor asks for it. */
function cloudAction() {
  let runs = 0
  const go = () => { runs++ }
  if (nav.cloudGate(go, 'Sign in to save to the cloud.')) go()
  return () => runs
}

test('signing in with Google resumes the action that asked for it, once', async () => {
  const runs = cloudAction()
  assert.equal(acct.open, true)
  assert.equal(acct.why, 'Sign in to save to the cloud.')
  assert.equal(await signInGoogle(), '')
  assert.equal(runs(), 1)
  assert.equal(acct.open, false)
  assert.equal(acct.user.email, 'robin@example.com')
  assert.equal(lib.signedIn, true)
})

test('a new email account confirms its email first, and the action waits for that', async () => {
  const runs = cloudAction()
  assert.equal(await signUp('new@example.com', 'long enough'), '')
  assert.deepEqual(sent.confirm, ['new@example.com'])
  assert.equal(acct.dlg.kind, 'verify')
  await verified()
  assert.equal(runs(), 0)
  assert.equal(acct.dlg.kind, 'verify')
  auth.currentUser.emailVerified = true // the link was opened
  await verified()
  assert.equal(runs(), 1)
  assert.equal(acct.dlg, null)
  assert.equal(acct.user.verified, true)
})

test('cancelling drops the action, even if the sign-in still completes', async () => {
  let shut; hold = new Promise((r) => { shut = r })
  const runs = cloudAction()
  const google = signInGoogle()
  closeSurface()
  shut()
  await google
  assert.equal(acct.user.email, 'robin@example.com')
  assert.equal(runs(), 0)
  assert.equal(acct.then, null)
  askSignIn()
  assert.equal(runs(), 0)
})

test('signing in with another account says the character asked for isn\'t in it (F-account-01, #979)', async (t) => {
  t.after(() => Object.assign(lib, { chars: [], openTabs: [] }))
  users.set('ann@example.com', { u: person('ann@example.com', 'password', true), password: 'right one' })
  assert.equal(await signInEmail('ann@example.com', 'right one'), '')
  const row = addEntry({ name: 'Ash', where: 'cloud' })
  await signOut()
  notes = []
  openChar(row.id)
  assert.equal(acct.open, true)
  assert.equal(acct.why, 'Sign in to open “Ash”.')
  assert.equal(await signInGoogle(), '')
  assert.equal(acct.user.email, 'robin@example.com')
  assert.deepEqual(lib.chars, [])
  assert.deepEqual(notes, ['Signed in as robin@example.com', '“Ash” isn\'t in the account you signed in with.'])
})

test('closing the Google window is not an error', async () => {
  const runs = cloudAction()
  hold = Promise.reject(Object.assign(new Error('x'), { code: 'auth/popup-closed-by-user' }))
  assert.equal(await signInGoogle(), '')
  assert.equal(acct.open, true)
  assert.equal(runs(), 0)
})

test('an email that has an account and one that does not read the same', async () => {
  users.set('has@example.com', { u: person('has@example.com', 'password', true), password: 'right one' })
  assert.equal(await signInEmail('has@example.com', 'nope'), await signInEmail('none@example.com', 'nope'))
  assert.equal(await sendReset('has@example.com'), '')
  assert.equal(await sendReset('none@example.com'), '')
  const taken = await signUp('has@example.com', 'long enough')
  assert.match(taken, /^We couldn't create an account/)
  assert.doesNotMatch(taken, /has@example|already (has|exists|in use|registered)|Firebase/)
})

test('an account that was never confirmed can ask for a link', async () => {
  users.set('old@example.com', { u: person('old@example.com', 'password', false), password: 'right one' })
  await signInEmail(' old@example.com ', 'right one')
  assert.equal(acct.dlg, null) // no cloud action and no dialog open: nothing interrupts
  assert.equal(nav.cloudGate(() => {}), false)
  assert.equal(acct.dlg.kind, 'verify')
  assert.equal(acct.linkSent, false)
  await sendLink()
  assert.equal(acct.linkSent, true)
  assert.deepEqual(sent.confirm, ['old@example.com'])
})

test('signing out leaves browser characters alone', async () => {
  addEntry({ name: 'Brakka' })
  await signInGoogle()
  const before = JSON.stringify(lib.chars)
  await signOut()
  assert.equal(acct.user, null)
  assert.equal(lib.signedIn, false)
  assert.equal(JSON.stringify(lib.chars), before)
})

test('a sign-in or sign-out in another tab, or in another project, is followed', async () => {
  enter(person('robin@example.com', 'google.com', true))
  assert.equal(lib.signedIn, true)
  tell(null)
  assert.equal(lib.signedIn, false)
})

test('an anonymous session is signed out', () => {
  tell({ ...person('', 'anonymous', false), isAnonymous: true })
  assert.equal(acct.user, null)
  assert.equal(acct.ready, true)
})

test('an action asked for before the session is known waits for it', async () => {
  stop(); acct.ready = false
  const runs = cloudAction()
  assert.equal(acct.open, false)
  auth.currentUser = person('robin@example.com', 'google.com', true)
  stop = startAccount()
  await new Promise((r) => setTimeout(r))
  assert.equal(runs(), 1)
  assert.equal(acct.open, false)
})

test('the browser\'s connection is followed', (t) => {
  const listeners = {}
  const nav0 = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  const connection = { onLine: false }
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: connection })
  globalThis.window = { addEventListener: (e, f) => { listeners[e] = f }, removeEventListener: (e) => { delete listeners[e] } }
  const stopRetry = startSaveRetry()
  t.after(() => { stopRetry(); delete globalThis.window; Object.defineProperty(globalThis, 'navigator', nav0) })
  assert.equal(acct.net, 'offline')
  connection.onLine = true; listeners.online()
  assert.equal(acct.net, 'ok')
})

test('signing out with unsaved cloud changes in any tab asks first', async () => {
  await signInGoogle()
  const row = addEntry({ name: 'Brakka', where: 'cloud' })
  Object.assign(lib, { openTabs: [row.id], unsaved: [row.id] })
  askSignOut()
  assert.equal(acct.dlg?.kind, 'signout')
  assert.equal(acct.user?.email, 'robin@example.com')
  await signOut() // Don't save
  assert.deepEqual([acct.user, lib.openTabs, lib.unsaved], [null, [], []])
  Object.assign(lib, { chars: [] })
})

test('confirming who you are: the password, and a closed Google window is neither a yes nor an error', async () => {
  await signUp('ada@example.com', 'long enough')
  assert.deepEqual(await confirmIdentity('wrong'), { ok: false, error: "That password isn't right." })
  assert.deepEqual(await confirmIdentity('long enough'), { ok: true, error: '' })
  await signOut()
  await signInGoogle()
  closed = true
  assert.deepEqual(await confirmIdentity(), { ok: false, error: '' })
})

test('deleting the account takes the cloud characters off the list and signs out; browser ones stay, edits and all', async () => {
  await signInGoogle()
  const cloud = addEntry({ name: 'Brakka', where: 'cloud' })
  const here = addEntry({ name: 'Pip' })
  Object.assign(lib, { openId: here.id, openTabs: [here.id, cloud.id], dirty: true })
  assert.equal(await deleteAccount(), '')
  assert.equal(acct.user, null)
  assert.deepEqual(lib.chars.map((c) => c.name), ['Pip'])
  assert.deepEqual([lib.openTabs, lib.openId, lib.dirty], [[here.id], here.id, true])
  Object.assign(lib, { chars: [] })
})

test('a deletion that fails says so, and stays signed in to try again', async (t) => {
  t.mock.method(console, 'error', () => {})
  await signInGoogle()
  addEntry({ name: 'Brakka', where: 'cloud' })
  serverFails = 'functions/internal'
  assert.equal(await deleteAccount(), "Your account wasn't fully deleted. Try again to finish.")
  serverFails = 'functions/failed-precondition'
  assert.equal(await deleteAccount(), "Confirm it's you again, then delete.")
  assert.equal(acct.user?.email, 'robin@example.com')
  Object.assign(lib, { chars: [] })
})

// #1004: the sign-in dialog's heading and the line over the form used to stay "Sign in" and "Keep characters in the
// cloud..." on the password-reset face. The copy lives in signInFace.js, so it reads without a browser; the parse below
// checks the dialog and the form are wired to it.
const ELEMENT = 1
const INTERPOLATION = 5
const sfc = (name) => readFileSync(fileURLToPath(new URL(`./${name}`, import.meta.url)), 'utf8')
const body = (src) => src.replace(/<(script|style)[\s\S]*?<\/\1>/g, (x) => x.replace(/[^\n]/g, ' '))
const kids = (n) => (n.children || []).filter((c) => c.type === ELEMENT)
const inside = (n) => kids(n).flatMap((c) => [c, ...inside(c)])
const attr = (n, name) => n.props.find((p) => p.type === 6 ? p.name === name : p.type === 7 && p.name === 'bind' && p.arg?.content === name)
const of = (n, name) => { const a = attr(n, name); return a?.type === 6 ? a.value?.content : a?.exp?.content }
const words = (n) => (n.children || []).filter((c) => c.type === INTERPOLATION).map((c) => c.content?.content ?? c.content ?? '').join('')

test('the reset face is titled for the reset, with a line about setting a new password', () => {
  const head = faceHead('reset', 'Sign in to save to the cloud.')
  assert.equal(head.label, 'Reset your password')
  assert.match(head.lead, /new password/)
  assert.doesNotMatch(head.lead, /Keep characters in the cloud/)
})

test('the sign-in face keeps its heading and the line about the cloud, or why it opened', () => {
  assert.deepEqual(faceHead('in'), { label: 'Sign in', lead: 'Keep characters in the cloud and open them on any device.' })
  assert.deepEqual(faceHead('in', 'Sign in to save to the cloud.'), { label: 'Sign in', lead: 'Sign in to save to the cloud.' })
})

test('the face after sending the link is still the reset, and says nothing twice', () => {
  assert.equal(faceHead('sent').label, 'Reset your password')
  assert.equal(faceHead('sent').lead, '')
})

test('the sign-in dialog takes its name, heading and line from the face (F-account-03)', () => {
  const src = sfc('SignInDialogs.vue')
  const dialog = parse(body(src)).children.filter((c) => c.type === ELEMENT).flatMap(inside).find((n) => n.tag === 'q-dialog' && inside(n).some((c) => c.tag === 'AuthForm'))
  assert.ok(dialog, 'no <q-dialog> holds <AuthForm>')
  const heading = inside(dialog).find((n) => n.tag === 'div' && /(^| )text-h6( |$)/.test(of(n, 'class') ?? ''))
  assert.ok(heading, 'the sign-in dialog has no text-h6 heading')
  assert.ok(words(heading), 'the heading is a fixed word, so it cannot follow the face')
  assert.equal(of(dialog, 'aria-label'), words(heading), 'the name a screen reader hears must be the heading shown')
  const lead = inside(dialog).find((n) => /(^| )text-grey-5( |$)/.test(of(n, 'class') ?? ''))
  assert.ok(lead, 'the line over the form is gone')
  const guard = lead.props.find((p) => p.type === 7 && p.name === 'if')?.exp?.content ?? ''
  assert.match(guard, /face|head/, 'the line over the form must change with the face')
  const form = inside(dialog).find((n) => n.tag === 'AuthForm')
  assert.ok(form.props.some((p) => p.type === 7 && p.name === 'on' && p.arg?.content === 'face'), 'AuthForm must report its face')
})

test('the sign-in form reports its face, and the reset line lives above it', () => {
  const script = /<script[\s\S]*?<\/script>/.exec(sfc('AuthForm.vue'))[0]
  assert.match(script, /defineEmits\(\['face'\]\)/)
  assert.match(script, /watch\(mode,[\s\S]*?emit\('face', m\)/)
  assert.doesNotMatch(body(sfc('AuthForm.vue')), /Enter your email to get a link for setting a new password/, 'the reset line belongs over the form, not inside it')
})

// #1005: both delete dialogs counted in the plural whatever the count ("1 saved in this browser stay", "1 CritCrafter
// cloud character and their viewer links"). The sentences live in deleteCopy.js, so they read without a browser; the
// parse below checks the dialogs say them.
const copy = await import('./deleteCopy.js')

test('the line under "Delete N cloud characters?" agrees with its counts (F-account-04)', () => {
  assert.equal(copy.deleteCharsNote(1, 1), 'It is deleted for good, on every device, and its viewer link stops working. 1 saved in this browser stays, and so does your account.')
  assert.equal(copy.deleteCharsNote(2, 3), 'They are deleted for good, on every device, and their viewer links stop working. 3 saved in this browser stay, and so does your account.')
  assert.equal(copy.deleteCharsNote(3, 0), 'They are deleted for good, on every device, and their viewer links stop working. 0 saved in this browser stay, and so does your account.')
})

test('the list of what goes with the account names one viewer link for one character (F-account-04)', () => {
  assert.equal(copy.deleteAccountChars(1), '1 CritCrafter cloud character and its viewer link')
  assert.equal(copy.deleteAccountChars(4), '4 CritCrafter cloud characters and their viewer links')
})

test('the two delete dialogs take their counts from deleteCopy (F-account-04)', () => {
  const src = body(sfc('AcctDialogs.vue'))
  const dialogs = parse(src).children.filter((c) => c.type === ELEMENT).flatMap(inside).filter((n) => n.tag === 'q-dialog')
  const dialog = dialogs.find((d) => of(d, 'aria-label') === 'Delete cloud characters')
  assert.ok(dialog, 'no "Delete cloud characters" dialog')
  assert.ok(inside(dialog).some((n) => n.tag === 'q-card-section' && words(n).includes('deleteCharsNote(')), 'the delete-cloud-characters line must come from deleteCharsNote')
  const account = dialogs.find((d) => of(d, 'aria-label') === 'Delete account')
  assert.ok(account, 'no "Delete account" dialog')
  assert.ok(inside(account).some((n) => n.tag === 'li' && words(n).includes('deleteAccountChars(')), 'the cloud characters item must come from deleteAccountChars')
})
