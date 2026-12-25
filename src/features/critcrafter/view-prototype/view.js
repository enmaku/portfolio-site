// PROTOTYPE, THROWAWAY (#709, map #639): a character opened from a viewer link, /projects/critcrafter/view/<share key>.
// ?view=ok|own|gone|newer|offline is what the link leads to; ?ro=A|B|C is the take. In memory only, nothing is fetched.
// A: a tab beside the visitor's Library; editing controls are gone; table state can be played with, nothing is kept.
// B: a page of its own without tabs or planner; a plain sheet with a Build tab; nothing on it can be changed.
// C: the whole editor with its controls greyed and locked; clicking one offers a copy; table state is kept in this browser.
// Markers in the components: data-edit changes the character, data-play changes table state, data-playonly only makes sense in play.
import { reactive, computed, watch } from 'vue'
import { Notify } from 'quasar'
import { lib, nav, addEntry, askStorage } from '../library-prototype/library.js'

export const TAKES = { A: 'Tab, controls gone', B: 'Page of its own', C: 'Editor, locked' }
export const LINKS = { ok: "Someone else's", own: 'My own', gone: 'Dead link', newer: 'Newer format', offline: 'No connection' }
export const view = reactive({ take: 'A', link: null, of: '', copying: false, name: '' })

export const ro = computed(() => lib.openId === 'shared') // the read-only character is on screen
export const isOwn = computed(() => view.link === 'own' && lib.signedIn) // signed out, an owner is a visitor like any other
export const problem = computed(() => ro.value && ['gone', 'newer', 'offline'].includes(view.link))
export const gone = computed(() => ro.value && view.take !== 'C') // editing controls are absent, not locked
export const alone = computed(() => ro.value && view.take === 'B')
export const ownEntry = () => lib.chars.find((c) => c.name === view.of) || lib.chars.find((c) => c.name === 'Ysolde Vane')

export function setLink(link, of) {
  view.link = link; view.of = of || ''
  const base = { id: 'shared', name: 'Wren Ashdown', cls: 'Wizard', level: 5, ancestry: 'Human', heritage: 'Versatile Human', preset: 'import', folder: '', where: 'shared', shareKey: '7f3a…c21', autosave: false, edited: Date.now() }
  lib.shared = link === 'own' && ownEntry() ? { ...base, name: ownEntry().name } : base
}

/* ---------- save a copy ---------- */
export function askCopy() {
  const taken = (n) => lib.chars.some((c) => c.name === n)
  let n = lib.shared.name; for (let k = 2; taken(n); k++) n = `${lib.shared.name} (${k})`
  view.name = n; view.copying = true
}
export function saveCopy(where) {
  view.copying = false
  if (where === 'cloud' && !nav.cloudGate(() => saveCopy(where), 'Sign in to save your copy to the cloud.')) return
  const c = addEntry({ ...lib.shared, name: view.name.trim() || 'Unnamed character', where, shareKey: where === 'cloud' ? Math.random().toString(16).slice(2, 10) : null, autosave: true, edited: Date.now() })
  if (where === 'browser') askStorage()
  // A and B: the copy takes the shared character's place. C: it opens beside it.
  if (view.take !== 'C') lib.openTabs = lib.openTabs.map((t) => (t === 'shared' ? c.id : t))
  nav.open(c.id, { replace: view.take !== 'C', keep: true }); nav.rename(c.name)
  nav.notify(`Saved “${c.name}” ${where === 'cloud' ? 'to the cloud' : 'in this browser'}. You are now editing your copy.`)
}
export function editOwn(o = {}) { const c = ownEntry(); lib.openTabs = lib.openTabs.filter((t) => t !== 'shared'); nav.open(c.id, o) }

/* ---------- the markers at work ---------- */
watch([ro, () => view.take], () => { for (const t of 'ABC') document.body.classList.toggle('vw-' + t, ro.value && view.take === t) }, { immediate: true })
// C: a locked control says why, and offers the way out.
function locked(e) {
  if (!ro.value || view.take !== 'C' || !e.target.closest?.('[data-edit]')) return
  if (e.type === 'keydown' && ['Tab', 'Escape'].includes(e.key)) return
  e.preventDefault(); e.stopPropagation()
  if (e.type === 'click') Notify.create({ group: 'locked', badgeStyle: 'display:none', message: isOwn.value ? 'This is the shared view of your character.' : `“${lib.shared.name}” is read-only.`, icon: 'lock', color: 'grey-9', position: 'top', timeout: 4000, actions: [isOwn.value ? { label: 'Edit it', color: 'white', noCaps: true, handler: () => editOwn() } : { label: 'Save a copy', color: 'white', noCaps: true, handler: askCopy }] })
}
export function startLocks() { const on = ['click', 'mousedown', 'keydown']; for (const t of on) window.addEventListener(t, locked, true); return () => { for (const t of on) window.removeEventListener(t, locked, true) } }
