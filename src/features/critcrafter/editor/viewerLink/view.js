// #709, #754: a character opened from a viewer link, /projects/critcrafter/view/<share key>. Its share document is read without an
// account and worked out in memory: a tab beside the visitor's Library, open as 'shared'. Editing controls are gone; table
// state can be played with and nothing is kept. Your own link opens your character for editing instead.
// Markers in the components: data-edit changes the character, data-play changes table state, data-playonly only makes sense
// in play. While a character is read-only the body carries `cc-readonly`, and view.css hides the data-edit ones.
import { reactive, computed, watch, markRaw } from 'vue'
import { summaryOf, SCHEMA_VERSION } from '../../engine/index.js'
import { getPortfolioFirestore } from '../../../account-owner/firebase/firestore.js'
import { readShare } from '../storage/shareLink.js'
import { lib, nav, saveAsNew, goOnWith, closeNow, forget, refresh } from '../library/library.js'

const fromCloud = async (key) => {
  const db = getPortfolioFirestore()
  if (!db) throw new Error('Firebase is not configured here')
  return readShare(db, key)
}
let read = fromCloud
/** For tests: another place to read shared characters from. */
export function useShareReader(reader) { read = reader || fromCloud }

// link: loading | ok | gone (no such link) | newer (a newer format, or newer rules than this tab's) | offline
export const view = reactive({ link: null, key: '', copying: false, name: '' })

const ownEntry = () => lib.chars.find((c) => c.shareKey && c.shareKey === view.key)
const visiting = computed(() => lib.openId === 'shared')
// The character on screen is read-only: someone else's, or one saved by rules that were since withdrawn (#759).
export const ro = computed(() => visiting.value || lib.locks[lib.openId] === 'readonly')
export const isOwn = computed(() => visiting.value && lib.signedIn && !!ownEntry()) // signed out, an owner is a visitor like any other
export const problem = computed(() => visiting.value && !isOwn.value && ['gone', 'newer', 'offline'].includes(view.link))

const row = (key, o) => ({ id: 'shared', name: 'Shared character', cls: '', level: 1, ancestry: '', heritage: '', folder: '', preset: null, where: 'shared', shareKey: key, autosave: false, ...o })

let turn = 0
/** The address names this key. A tab that already shows it stays as it is; otherwise the character is read. */
export async function setLink(key) {
  if (view.key === key && lib.openTabs.includes('shared') && ['loading', 'ok'].includes(view.link)) return
  const mine = ++turn
  forget('shared') // nothing of the last one stays
  delete lib.locks.shared
  Object.assign(view, { key, link: 'loading', copying: false })
  lib.shared = row(key)
  let document
  try { document = await read(key) } catch (error) {
    console.error(error)
    if (mine === turn) view.link = 'offline'
    return
  }
  if (mine !== turn) return
  if (!document) { view.link = 'gone'; return }
  // Before anything else is read from it: a newer format may have moved what a row is made of.
  if (document.schemaVersion > SCHEMA_VERSION) { view.link = 'newer'; return }
  try {
    const { name, level, class: cls, ancestry, heritage } = summaryOf(document)
    lib.shared = row(key, { name: name || 'Unnamed character', cls, level, ancestry, heritage, document: markRaw(document) })
    view.link = 'ok'
  } catch (error) {
    console.error(error)
    view.link = 'gone' // not a character
  }
}

/* ---------- save a copy ---------- */
export function askCopy() {
  if (view.link !== 'ok') return // nothing to copy yet
  const taken = (n) => lib.chars.some((c) => c.name === n)
  let n = lib.shared.name; for (let k = 2; taken(n); k++) n = `${lib.shared.name} (${k})`
  view.name = n; view.copying = true
}
export async function saveCopy(where) {
  // #976: asking for a sign-in leaves the copy window, and the name typed in it, for the user to go on with afterwards.
  if (where === 'cloud' && !nav.cloudGate(() => saveCopy(where), 'Sign in to save your copy to the cloud.')) return
  view.copying = false
  if (where === 'cloud') {
    // Signing in may show that the link is the visitor's own. Its character opens for editing, and no copy of it is made.
    // This runs as soon as there is a user, before their characters are listed.
    await refresh()
    if (isOwn.value || lib.openId !== 'shared') return
  }
  const c = await saveAsNew({ name: view.name, where, copy: true })
  if (!c || lib.openId !== 'shared') return
  lib.openTabs = lib.openTabs.map((t) => (t === 'shared' ? c.id : t)) // the copy takes the shared character's place
  goOnWith(c.id, { replace: true })
  nav.notify(`Saved “${c.name}” ${where === 'cloud' ? 'to the cloud' : 'in this browser'}. You are now editing your copy.`)
}
export function editOwn(o = {}) { const c = ownEntry(); closeNow('shared'); nav.open(c.id, o) }

/** #997: "Go to my Library" on a link that shows nothing takes its tab with it, rather than leaving an empty "Shared character" behind. */
export function leaveLink() { closeNow('shared'); nav.home() }

/** Started by the editor root: the body class that hides editing controls, in menus and dialogs too. */
export function startReadOnly() {
  const set = (on) => document.body.classList.toggle('cc-readonly', on)
  const stop = watch(ro, set, { immediate: true })
  return () => { stop(); set(false) }
}
