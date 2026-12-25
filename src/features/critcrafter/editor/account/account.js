// #697, #751: who is signed in, and what waits for a sign-in. Sign-in is the site's shared one (features/account-owner), so
// signing in or out here does the same in Time Tracker and Game Manager. The cloud itself is still a toy (`acct.net`).
import { reactive, computed, watch } from 'vue'
import {
  createAccountWithEmailPassword, isAccountOwnerUser, isPortfolioFirebaseConfigured, refreshAccountOwner, sendConfirmationEmail,
  sendPasswordReset, signInWithEmailPassword, signInWithGooglePopup, signOutAccountOwner, subscribeAccountOwnerAuthState,
} from '../../../account-owner/firebase/auth.js'
import { signInMessage } from '../../../account-owner/signInMessages.js'
import { state } from '../store/index.js'
import { lib, nav, save, current, newShareKey } from '../library/library.js'

export const CAP = 100 // cloud characters per account (#694)
export const acct = reactive({
  ready: false, // whether we know yet if someone is signed in
  user: null, // { uid, email, name, provider: google | password, verified }
  net: 'ok', // ok | offline | error
  open: false, // the sign-in dialog
  settings: false, // the Account dialog
  why: '', // the line over the sign-in form: what the user was doing
  then: null, // what to go on with after signing in (and verifying)
  linkSent: false, // a confirm-your-email link went out from this tab
  dlg: null, // { kind: verify | signout | delChars | delAccount | move }
})
export const signedIn = computed(() => !!acct.user)
export const cloudChars = computed(() => lib.chars.filter((c) => c.where === 'cloud'))
export const browserChars = computed(() => lib.chars.filter((c) => c.where === 'browser'))
export const netText = computed(() => (acct.net === 'offline' ? "You're offline." : "The cloud didn't answer."))
export const initial = computed(() => (acct.user?.name || acct.user?.email || '?')[0].toUpperCase())

function setUser(u) {
  const known = isAccountOwnerUser(u) // an anonymous session counts as signed out
  if (acct.user?.uid !== (known ? u.uid : undefined)) acct.linkSent = false
  if (acct.user && !known) { acct.dlg = null; acct.settings = false; acct.then = null }
  acct.user = known ? { uid: u.uid, email: u.email || '', name: u.displayName || '', provider: u.providerData.some((p) => p.providerId === 'google.com') ? 'google' : 'password', verified: u.emailVerified } : null
  lib.signedIn = known
}
/** Follow the shared session: this tab, another tab, or another project on the site. Started by the editor root. */
export function startAccount() {
  return subscribeAccountOwnerAuthState((u) => { arrived(u); acct.ready = true })
}
export function askSignIn(then = null, why = '') { acct.then = then; acct.why = why; acct.dlg = null; acct.settings = false; acct.open = true }
export function closeSurface() { acct.open = false; acct.settings = false; acct.why = ''; acct.then = null }
function goOn() { const t = acct.then; acct.then = null; if (t) t() }
// Someone is signed in. If the sign-in dialog is open it has done its job: confirm the email first, or go on with what asked.
function arrived(u) {
  setUser(u)
  if (!acct.user || !acct.open) return
  acct.why = ''; acct.open = false
  if (!acct.user.verified) { acct.dlg = { kind: 'verify' }; return }
  nav.notify(`Signed in as ${acct.user.email}`); goOn()
}

/* ---------- each returns what went wrong, in words for the user, or '' ---------- */
async function attempt(action, fn) {
  if (!isPortfolioFirebaseConfigured()) return "Sign-in isn't set up here."
  try { await fn(); return '' } catch (err) { return signInMessage(err, action) }
}
export const signInGoogle = () => attempt('google', async () => arrived(await signInWithGooglePopup()))
export const signInEmail = (email, pw) => attempt('signIn', async () => arrived(await signInWithEmailPassword(email.trim(), pw)))
export async function signUp(email, pw) {
  const err = await attempt('signUp', async () => arrived(await createAccountWithEmailPassword(email.trim(), pw)))
  if (!err) { const unsent = await sendLink(); if (unsent) nav.notify(unsent, 'info') } // the account exists either way
  return err
}
export const sendReset = (email) => attempt('reset', () => sendPasswordReset(email.trim()))
export const sendLink = () => attempt('confirm', async () => { await sendConfirmationEmail(); acct.linkSent = true })

/** The Send link buttons. */
export async function askLink() { const err = await sendLink(); nav.notify(err || `Sent a link to ${acct.user?.email}`, err ? 'info' : undefined) }
/** "I've confirmed": ask Firebase, and go on with what was waiting if it agrees. */
export async function verified() {
  const err = await attempt('refresh', async () => setUser(await refreshAccountOwner()))
  if (err) { nav.notify(err, 'info'); return }
  if (!acct.user) return
  if (!acct.user.verified) { nav.notify(`${acct.user.email} isn't confirmed yet. Open the link in the email, then try again.`, 'info'); return }
  acct.dlg = null; nav.notify('Email confirmed'); goOn()
}

export function askSignOut() { if (lib.dirty && current.value?.where === 'cloud') acct.dlg = { kind: 'signout' }; else signOut() }
export async function signOut() {
  acct.settings = false; acct.open = false; acct.dlg = null; acct.then = null
  const { dirty } = lib
  lib.dirty = false // first: an open cloud character closes as soon as the session ends, unless it has unsaved changes
  try { await signOutAccountOwner() } catch { lib.dirty = dirty; nav.notify("Couldn't sign out. Try again.", 'info'); return }
  lib.saveFailed = false; setUser(null)
}
export function deleteCloudChars() {
  const gone = cloudChars.value.map((c) => c.id); const n = gone.length
  if (gone.includes(lib.openId)) { lib.dirty = false; lib.saveFailed = false; nav.home() }
  lib.openTabs = lib.openTabs.filter((t) => !gone.includes(t))
  lib.chars = lib.chars.filter((c) => c.where !== 'cloud'); acct.dlg = null
  return n
}
export function moveMany(ids) {
  const go = () => {
    for (const c of lib.chars) if (ids.includes(c.id)) { c.where = 'cloud'; c.shareKey = newShareKey() }
    acct.dlg = null; nav.notify(`Moved ${ids.length} character${ids.length === 1 ? '' : 's'} to the cloud`)
  }
  if (nav.cloudGate(go)) go()
}
function whenReady(fn) { const stop = watch(() => acct.ready, (r) => { if (r) { stop(); fn() } }) }
// Every cloud action passes here: sign in first, confirm the email first, and a connection. True means go ahead.
nav.cloudGate = (then, why = 'Sign in to use the cloud.') => {
  if (!acct.ready) { whenReady(() => { if (nav.cloudGate(then, why)) then() }); return false }
  if (!acct.user) { askSignIn(then, why); return false }
  if (!acct.user.verified) { acct.then = then; acct.dlg = { kind: 'verify' }; return false }
  if (acct.net !== 'ok') { nav.notify(`${netText.value} Nothing was changed.`, 'info'); return false }
  return true
}
nav.askSignIn = () => askSignIn()
nav.cloudDown = () => acct.net !== 'ok'
// Back online: a save that failed goes through by itself. Started by the editor root.
export const startSaveRetry = () => watch(() => acct.net, (n) => { if (n === 'ok' && lib.saveFailed) save() })
export const optionsNote = computed(() => (acct.user ? 'For you, on every character and every device you sign in on.' : 'For you, on every character in this browser. Sign in to have them on every device.'))
export const options = state.options
