// #697: sign-in, account and cloud status. In memory only: nothing talks to Firebase; "signed in" is a flag.
// Real sign-in: src/features/account-owner/firebase/auth.js.
import { reactive, computed, watch } from 'vue'
import { state } from '../store/index.js'
import { lib, nav, save, current, newShareKey } from '../library/library.js'

export const CAP = 100 // cloud characters per account (#694)
const USERS = {
  google: { email: 'robin@example.com', name: 'Robin Example', provider: 'google', verified: true },
  email: { email: 'robin@example.com', name: '', provider: 'password', verified: true },
  unverified: { email: 'robin@example.com', name: '', provider: 'password', verified: false },
}
export const acct = reactive({
  user: { ...USERS.google },
  net: 'ok', // ok | offline | error
  open: false, // the sign-in dialog
  settings: false, // the Account dialog
  why: '', // the line over the sign-in form: what the user was doing
  then: null, // what to go on with after signing in (and verifying)
  dlg: null, // { kind: verify | signout | delChars | delAccount | move }
})
export const signedIn = computed(() => !!acct.user)
export const cloudChars = computed(() => lib.chars.filter((c) => c.where === 'cloud'))
export const browserChars = computed(() => lib.chars.filter((c) => c.where === 'browser'))
export const netText = computed(() => (acct.net === 'offline' ? "You're offline." : "The cloud didn't answer."))
export const initial = computed(() => (acct.user?.name || acct.user?.email || '?')[0].toUpperCase())

export function setUser(k) { acct.user = USERS[k] ? { ...USERS[k] } : null; lib.signedIn = !!acct.user; acct.dlg = null }
export function askSignIn(then = null, why = '') { acct.then = then; acct.why = why; acct.dlg = null; acct.settings = false; acct.open = true }
export function closeSurface() { acct.open = false; acct.settings = false; acct.why = ''; acct.then = null }
function goOn() { const t = acct.then; acct.then = null; if (t) t() }
export function signInAs(k, email) {
  setUser(k); if (email && k !== 'google') acct.user.email = email
  acct.why = ''
  acct.open = false
  if (!acct.user.verified) { acct.dlg = { kind: 'verify' }; return }
  nav.notify(`Signed in as ${acct.user.email}`); goOn()
}
export function verified() { acct.user.verified = true; acct.dlg = null; nav.notify('Email confirmed'); goOn() }
export function askSignOut() { if (lib.dirty && current.value?.where === 'cloud') acct.dlg = { kind: 'signout' }; else signOut() }
export function signOut() { lib.dirty = false; lib.saveFailed = false; acct.settings = false; acct.open = false; setUser(null) }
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
// Every cloud action passes here: sign in first, confirm the email first, and a connection. True means go ahead.
nav.cloudGate = (then, why = 'Sign in to use the cloud.') => {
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
