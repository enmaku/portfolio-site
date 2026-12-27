// #697, #751: who is signed in, and what waits for a sign-in. Sign-in is the site's shared one (features/account-owner), so
// signing in or out here does the same in Time Tracker and Game Manager.
import { reactive, computed, watch } from 'vue'
import {
  createAccountWithEmailPassword, getPortfolioAuth, isAccountOwnerUser, isPortfolioFirebaseConfigured, reauthenticateAccountOwner,
  refreshAccountOwner, sendConfirmationEmail, sendPasswordReset, signInWithEmailPassword, signInWithGooglePopup, signOutAccountOwner, subscribeAccountOwnerAuthState,
} from '../../../account-owner/firebase/auth.js'
import { deleteAccountAndData } from '../../../account-owner/firebase/deleteAccount.js'
import { getPortfolioFirestore } from '../../../account-owner/firebase/firestore.js'
import { cloudStore, CAP } from '../storage/cloudStore.js'
import { signInMessage } from '../../../account-owner/signInMessages.js'
import { state } from '../store/index.js'
import { lib, nav, save, current, move, eraseCloud, dropCloud, settle, useCloud, saveAway, canSaveAway, closeNow, entryOf, unfinished, retryFailed, displayName } from '../library/library.js'

export { CAP }
export const acct = reactive({
  ready: false, // whether we know yet if someone is signed in
  user: null, // { uid, email, name, provider: google | password, verified }
  net: 'ok', // ok | offline: what the browser says of the connection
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
  openCloud(acct.user?.uid ?? null, !!acct.user?.verified)
}
let cloudOf = null // whose cloud is open
function openCloud(uid, verified) {
  if (uid && verified && uid === cloudOf) return
  const db = uid && verified && getPortfolioFirestore()
  cloudOf = db ? uid : null
  useCloud(db ? cloudStore(db, uid, { renew: () => getPortfolioAuth().currentUser?.getIdToken(true) }) : null, uid)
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

/** The tabs with changes that aren't in the cloud, the one on screen first. */
export const unsavedCloud = () => [
  ...(lib.dirty && current.value?.where === 'cloud' ? [lib.openId] : []),
  ...lib.unsaved.filter((id) => entryOf(id)?.where === 'cloud'),
]
/** Can all of them be saved? An unfinished import can't. */
export const canSaveAll = () => unsavedCloud().every((id) => (id === lib.openId ? !unfinished.value : canSaveAway(id)))
export function askSignOut() { if (unsavedCloud().length) acct.dlg = { kind: 'signout' }; else signOut() }
/** Save every unsaved cloud tab, then sign out. If one can't be saved, stay signed in and say which. */
export async function saveAllAndSignOut() {
  acct.dlg = null
  for (const id of unsavedCloud()) {
    // A save of the one on screen that fails shows why itself (the save button, the conflict dialog).
    if (id === lib.openId) { if (!await save()) return }
    else if (!await saveAway(id)) { nav.notify(`Still signed in: “${displayName(id)}” couldn't be saved. Open it and save it.`, 'info'); return }
  }
  await signOut()
}
export async function signOut() {
  acct.settings = false; acct.open = false; acct.dlg = null; acct.then = null
  const { dirty } = lib
  // first: an open cloud character closes as soon as the session ends, unless it has unsaved changes
  if (current.value?.where !== 'browser') lib.dirty = false
  try { await signOutAccountOwner() } catch { lib.dirty = dirty; nav.notify("Couldn't sign out. Try again.", 'info'); return }
  lib.saveFailed = ''
  // What wasn't saved in another tab is given up. (The one on screen: useOpenCharacter.js closes it.)
  for (const t of [...lib.openTabs]) if (t !== lib.openId && entryOf(t)?.where === 'cloud') closeNow(t)
  setUser(null)
}
/** How many were deleted; 0 when they couldn't be. */
export async function deleteCloudChars() {
  if (!nav.cloudGate(deleteCloudChars, 'Sign in to delete your cloud characters.')) return 0
  acct.dlg = null
  return await eraseCloud() || 0
}
/**
 * #756: deleting the account takes a recent sign-in: the password, or Google's window. `error` is empty when the user closed
 * that window, so `ok` says whether it went through.
 */
export async function confirmIdentity(password) {
  let ok = false
  const error = await attempt('reauth', async () => { await reauthenticateAccountOwner(password); ok = true })
  return { ok, error }
}
/**
 * Delete the account and everything the site keeps under it (functions/account), after confirmIdentity. Characters saved in
 * this browser stay. Resolves to why not, or ''.
 */
export async function deleteAccount() {
  const { uid, verified } = acct.user
  await settle()
  // Nothing more is written to the cloud while it is being emptied.
  cloudOf = null
  useCloud(null, uid)
  try { await deleteAccountAndData() } catch (error) {
    console.error(error)
    openCloud(uid, verified)
    return error?.code === 'functions/failed-precondition'
      ? 'Confirm it\'s you again, then delete.'
      : 'Your account wasn\'t fully deleted. Try again to finish.'
  }
  dropCloud()
  await signOut()
  nav.notify('Account deleted')
  return ''
}
/** Move several characters, one at a time. What doesn't move says why. */
export async function moveMany(ids, where = 'cloud') {
  if (!nav.cloudGate(() => moveMany(ids, where), where === 'cloud' ? undefined : 'Sign in to move characters.')) return
  acct.dlg = null
  let n = 0
  for (const id of ids) if (await move(id, where, { quiet: true })) n++
  if (n) nav.notify(`Moved ${n} character${n === 1 ? '' : 's'} to ${where === 'cloud' ? 'the cloud' : `this browser. ${n === 1 ? 'Its viewer link no longer works' : 'Their viewer links no longer work'}.`}`)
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
const RETRY_EVERY = 15000 // a cloud that didn't answer, with the connection up
/**
 * Follow the browser's connection; a cloud save that failed goes through by itself once it can. Started by the editor root,
 * returns the function that stops.
 */
export function startSaveRetry({ every = RETRY_EVERY } = {}) {
  const follow = () => { acct.net = globalThis.navigator?.onLine === false ? 'offline' : 'ok' }
  follow()
  globalThis.window?.addEventListener('online', follow)
  globalThis.window?.addEventListener('offline', follow)
  const stop = watch(() => acct.net, (n) => { if (n === 'ok') retryFailed() })
  const timer = setInterval(() => { if (acct.net === 'ok') retryFailed() }, every)
  return () => {
    stop()
    clearInterval(timer)
    globalThis.window?.removeEventListener('online', follow)
    globalThis.window?.removeEventListener('offline', follow)
  }
}
export const optionsNote = computed(() => (acct.user ? 'For you, on every character and every device you sign in on.' : 'For you, on every character in this browser. Sign in to have them on every device.'))
export const options = state.options
