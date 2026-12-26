// #709: a character opened from a viewer link, /projects/critcrafter/view/<share key>. In memory only, nothing is fetched.
// It is a tab beside the visitor's Library, open as 'shared'. Editing controls are gone; table state can be played with and
// nothing is kept. Your own link opens your character for editing instead.
// Markers in the components: data-edit changes the character, data-play changes table state, data-playonly only makes sense
// in play. While a character is read-only the body carries `cc-readonly`, and view.css hides the data-edit ones.
import { reactive, computed, watch } from 'vue'
import { lib, nav, saveAsNew, goOnWith, closeNow, forget } from '../library/library.js'

// What the toy keys lead to: ok (someone else's character), newer (a newer format), offline (no connection). A key of one of
// your own characters is yours; any other key is gone.
export const TOY_LINKS = { '7f3ac21b': 'ok', 'newer-format': 'newer', 'no-connection': 'offline' }
export const view = reactive({ link: null, key: '', copying: false, name: '' })

const ownEntry = () => lib.chars.find((c) => c.shareKey && c.shareKey === view.key)
const visiting = computed(() => lib.openId === 'shared')
// The character on screen is read-only: someone else's, or one saved by rules that were since withdrawn (#759).
export const ro = computed(() => visiting.value || lib.locks[lib.openId] === 'readonly')
export const isOwn = computed(() => visiting.value && view.link === 'own' && lib.signedIn && !!ownEntry()) // signed out, an owner is a visitor like any other
export const problem = computed(() => visiting.value && ['gone', 'newer', 'offline'].includes(view.link))

export function setLink(key) {
  view.key = key
  const own = ownEntry()
  if (lib.shared?.shareKey !== key) forget('shared') // another link: nothing of the last one stays
  view.link = own ? 'own' : TOY_LINKS[key] || 'gone'
  const base = own || { name: 'Wren Ashdown', cls: 'Wizard', level: 5, ancestry: 'Human', heritage: 'Versatile Human', edited: Date.now() }
  lib.shared = { ...base, id: 'shared', preset: 'import', folder: '', where: 'shared', shareKey: key, autosave: false }
}

/* ---------- save a copy ---------- */
export function askCopy() {
  const taken = (n) => lib.chars.some((c) => c.name === n)
  let n = lib.shared.name; for (let k = 2; taken(n); k++) n = `${lib.shared.name} (${k})`
  view.name = n; view.copying = true
}
export async function saveCopy(where) {
  view.copying = false
  if (where === 'cloud' && !nav.cloudGate(() => saveCopy(where), 'Sign in to save your copy to the cloud.')) return
  const c = await saveAsNew({ name: view.name, where, copy: true })
  if (!c || lib.openId !== 'shared') return
  lib.openTabs = lib.openTabs.map((t) => (t === 'shared' ? c.id : t)) // the copy takes the shared character's place
  goOnWith(c.id, { replace: true })
  nav.notify(`Saved “${c.name}” ${where === 'cloud' ? 'to the cloud' : 'in this browser'}. You are now editing your copy.`)
}
export function editOwn(o = {}) { const c = ownEntry(); closeNow('shared'); nav.open(c.id, o) }

/** Started by the editor root: the body class that hides editing controls, in menus and dialogs too. */
export function startReadOnly() {
  const set = (on) => document.body.classList.toggle('cc-readonly', on)
  const stop = watch(ro, set, { immediate: true })
  return () => { stop(); set(false) }
}
