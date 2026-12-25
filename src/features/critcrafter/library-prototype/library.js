// PROTOTYPE, THROWAWAY (#695, map #639): the character library and the save model from the lifecycle decision (#694).
// In memory only. Nothing is written to IndexedDB or Firestore; "saved" is a flag on a toy entry.
// Opening any character shows the editor prototype's toy wizard with that character's name (the toy store holds one wizard).
import { reactive, computed } from 'vue'
import { state } from '../editor-prototype/store.js'
import { nativeItem } from '../dormancy-prototype/runeFiles.js' // #704: the open character's gear, runes in order

const day = 864e5
const ago = (ms) => Date.now() - ms
let seq = 100
const uid = () => 'c' + seq++
const key = () => Math.random().toString(16).slice(2, 6) + '…' + Math.random().toString(16).slice(2, 5)

function entry(o) {
  return { id: uid(), name: 'Unnamed character', cls: 'Wizard', level: 1, ancestry: 'Human', heritage: 'Versatile Heritage', edited: Date.now(), where: 'browser', folder: '', preset: 'import', shareKey: null, autosave: true, ...o }
}

const FEW = () => [
  entry({ name: 'Ysolde Vane', cls: 'Wizard', level: 5, ancestry: 'Human', heritage: 'Skilled Human', edited: ago(2 * 36e5), where: 'cloud', folder: 'Abomination Vaults', preset: 'import', shareKey: key() }),
  entry({ name: 'Brakka Ironsong', cls: 'Fighter', level: 5, ancestry: 'Dwarf', heritage: 'Forge Dwarf', edited: ago(3 * day), where: 'cloud', folder: 'Abomination Vaults', preset: 'levelup', shareKey: key() }),
  entry({ name: 'Pip Thistledown', cls: 'Bard', level: 4, ancestry: 'Halfling', heritage: 'Gutsy Halfling', edited: ago(9 * day), where: 'browser', folder: 'Abomination Vaults', preset: 'levelup' }),
  entry({ name: 'Ash-in-Winter', cls: 'Kineticist', level: 8, ancestry: 'Leshy', heritage: 'Cactus Leshy', edited: ago(1 * day), where: 'cloud', folder: 'Sunday one-shots', preset: 'import', shareKey: key() }),
  entry({ name: 'Test build (rogue)', cls: 'Rogue', level: 1, ancestry: 'Goblin', heritage: 'Unbreakable Goblin', edited: ago(20 * 6e4), where: 'browser', folder: '', preset: 'new' }),
  entry({ name: 'Marisol of the Tides', cls: 'Druid', level: 12, ancestry: 'Elf', heritage: 'Seer Elf', edited: ago(40 * day), where: 'browser', folder: '', preset: 'import' }),
  entry({ name: 'Old Pathbuilder import', cls: 'Champion', level: 7, ancestry: 'Human', heritage: 'Versatile Heritage', edited: ago(120 * day), where: 'cloud', folder: 'Retired', preset: 'import', shareKey: key() }),
]

export const lib = reactive({
  variant: 'A',
  signedIn: true,
  chars: FEW(),
  extraFolders: [], // folders made with "New folder" that have no characters yet
  // The open character: an entry id, or 'new' for one never saved (it lives only in the tab until the first Save).
  openId: null,
  draft: null, // the never-saved character's entry (name, preset) while openId === 'new'
  dirty: false, // unsaved changes (Autosave off, or never saved)
  saving: false,
  saveFailed: false, // #697: the last cloud save failed (offline, or the cloud didn't answer); dirty stays on
  storageAsked: false,
  openTabs: [], // C: characters open as in-app tabs, in order (ids or 'new')
  dlg: null, // { kind, ...args } shared dialogs: firstSave, del, conflict, unsaved, folder, share, rename
  loadOpen: false, // B: the Load Character dialog
  conflictNext: false, // demo: the stored copy was changed in another tab or on another device, so the next save asks
  view: { sort: 'edited', search: '', folder: '*', where: '*' },
})

export function setData(k) {
  lib.chars = k === 'empty' ? [] : FEW()
  lib.extraFolders = []
}

export const current = computed(() => (lib.openId === 'new' ? lib.draft : lib.chars.find((c) => c.id === lib.openId) || null))
// Signed out, cloud characters stay listed but greyed, with "Sign in to open" (owner, #695).
export const visible = computed(() => lib.chars)
export const locked = (c) => c.where === 'cloud' && !lib.signedIn
export const folders = computed(() => [...new Set([...visible.value.map((c) => c.folder).filter(Boolean), ...lib.extraFolders])].sort())
export const whereLabel = (w) => (w === 'cloud' ? 'Cloud' : 'This browser')
export const whereIcon = (w) => (w === 'cloud' ? 'cloud' : 'computer')
export const subtitle = (c) => `${c.cls} ${c.level} · ${c.heritage === c.ancestry ? c.ancestry : c.ancestry + ' (' + c.heritage + ')'}`

export function rel(t) {
  const m = Math.round((Date.now() - t) / 6e4)
  if (m < 1) return 'just now'
  if (m < 60) return m + ' min ago'
  const h = Math.round(m / 60)
  if (h < 24) return h + ' h ago'
  const d = Math.round(h / 24)
  if (d < 2) return 'yesterday'
  if (d < 30) return d + ' days ago'
  return new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
}

export const listed = computed(() => {
  const v = lib.view; const q = v.search.trim().toLowerCase()
  let xs = visible.value.filter((c) => (v.folder === '*' || c.folder === v.folder) && (v.where === '*' || c.where === v.where) &&
    (!q || [c.name, c.cls, c.ancestry, c.heritage, c.folder].join(' ').toLowerCase().includes(q)))
  const by = { edited: (a, b) => b.edited - a.edited, name: (a, b) => a.name.localeCompare(b.name), level: (a, b) => b.level - a.level || a.name.localeCompare(b.name), cls: (a, b) => a.cls.localeCompare(b.cls) || a.name.localeCompare(b.name) }
  return [...xs].sort(by[v.sort])
})

/* ---------- hooks set by the page: open a character in the editor, or leave it ---------- */
export const nav = { open: () => {}, home: () => {}, notify: () => {}, meta: () => ({}), rename: () => {}, cloudGate: () => true, cloudDown: () => false, importStart: () => {}, importFile: () => {}, unfinished: () => 0, importing: () => false }
// #698: an import can't be saved until everything in its report is settled and nothing is flagged. The number of items left, or 0.
export const unfinished = computed(() => nav.unfinished())
// Until the first save after an import, Autosave waits: only the user's own save (Finish import or the save button) stores it.
export const importing = computed(() => nav.importing())
const refuse = () => nav.notify(`Finish the import to save this character. ${unfinished.value} item${unfinished.value === 1 ? '' : 's'} left.`, 'lock')

/* ---------- actions ---------- */
// Leaving the open character (close, switch, new) with unsaved changes asks first. Autosave on and already saved: no question.
export function guard(then) {
  if (lib.openId && lib.dirty) lib.dlg = { kind: 'unsaved', then }
  else then()
}
export function openChar(id) {
  const c = lib.chars.find((x) => x.id === id)
  // #697: a cloud character needs sign-in and a connection, unless its tab is already open.
  if (c && c.where === 'cloud' && !lib.openTabs.includes(id) && !nav.cloudGate(() => openChar(id), `Sign in to open “${c.name}”.`)) return
  guard(() => { lib.dirty = false; lib.saveFailed = false; nav.open(id) })
}
// C: Home is a tab; leaving a character for it asks first in this prototype (the toy store can't keep a tab's edits).
export function goHome() { guard(() => { lib.dirty = false; nav.home() }) }
export function newChar() { guard(() => { lib.draft = entry({ name: '', preset: 'new', level: 1, edited: Date.now() }); lib.dirty = true; nav.open('new') }) }
export function closeChar() { const id = lib.openId; guard(() => { lib.dirty = false; lib.openTabs = lib.openTabs.filter((t) => t !== id); nav.home({ closed: id }) }) }

export function markChanged() {
  const c = current.value
  if (!c) return
  if (lib.openId !== 'new' && c.autosave && !importing.value) { save(); return }
  lib.dirty = true
}

export function save(opts = {}) {
  const c = current.value
  if (!c) return
  if (lib.saving) return
  if (unfinished.value) { refuse(); return }
  if (lib.openId === 'new') { lib.dlg = { kind: 'firstSave' }; return }
  if (lib.conflictNext && !opts.force) { lib.conflictNext = false; lib.dlg = { kind: 'conflict' }; return }
  if (c.rep) c.rep.finished = true
  // #697: a cloud save with no connection spins, then fails; the changes stay unsaved in the tab.
  if (c.where === 'cloud' && nav.cloudDown()) { lib.saving = true; lib.dirty = true; setTimeout(() => { lib.saving = false; lib.saveFailed = true }, 900); return }
  lib.saveFailed = false
  const m = nav.meta(); if (m.name) c.name = m.name; c.level = m.level
  lib.saving = true
  setTimeout(() => { lib.saving = false }, 1200)
  c.edited = Date.now(); lib.dirty = false
}

// First save: the user picks where it lives. Cloud needs sign-in (the sign-in screens are #697).
export function firstSave(where, name) {
  if (where === 'cloud' && !nav.cloudGate(() => firstSave(where, name), 'Sign in to save to the cloud.')) return
  const d = lib.draft
  if (d.rep) d.rep.finished = true
  const c = { ...d, id: uid(), where, name: name || 'Unnamed character', edited: Date.now(), shareKey: where === 'cloud' ? key() : null }
  c.level = nav.meta().level || c.level
  lib.chars.push(c); lib.draft = null; lib.dirty = false; lib.dlg = null
  nav.rename(c.name)
  lib.openTabs = lib.openTabs.map((t) => (t === 'new' ? c.id : t))
  if (where === 'browser') askStorage()
  nav.open(c.id, { replace: true, keep: true })
  nav.notify(where === 'cloud' ? `Saved “${c.name}” to the cloud` : `Saved “${c.name}” in this browser`)
}

export function askStorage() {
  if (lib.storageAsked) return
  lib.storageAsked = true
  nav.notify('This browser was asked to keep CritCrafter\'s storage (persistent storage). Prototype: nothing asked.', 'info')
}

export function saveAsCopy(id) {
  const src = id ? lib.chars.find((c) => c.id === id) : current.value
  if (!src) return
  if (!id && unfinished.value) { refuse(); return }
  if (!id && src !== lib.draft && src.rep) src.rep.finished = true
  if (src === lib.draft) { lib.dlg = { kind: 'firstSave' }; return }
  const c = { ...src, id: uid(), name: src.name + ' (copy)', edited: Date.now(), shareKey: src.where === 'cloud' ? key() : null }
  lib.chars.push(c); lib.dlg = null
  if (id) { nav.notify(`Duplicated as “${c.name}”`); return }
  lib.dirty = false
  nav.open(c.id, { keep: true })
  nav.rename(c.name)
  nav.notify(`Saved as “${c.name}”; you are now editing the copy`)
}

// #697: the way out of a failed cloud save. The copy lives in this browser; the cloud character keeps its last saved state.
export function saveCopyInBrowser() {
  const src = current.value; if (!src) return
  const c = { ...src, id: uid(), name: src.name + ' (copy)', where: 'browser', shareKey: null, edited: Date.now() }
  lib.chars.push(c); lib.dirty = false; lib.saveFailed = false
  nav.open(c.id, { keep: true }); nav.rename(c.name)
  nav.notify(`Saved “${c.name}” in this browser; you are now editing the copy`)
}

export function move(id, where, o = {}) {
  const c = lib.chars.find((x) => x.id === id)
  if (!c) return
  if (!nav.cloudGate(() => move(id, where), `Sign in to move “${c.name}” to the cloud.`)) return
  c.where = where
  c.shareKey = where === 'cloud' ? key() : null
  if (where === 'browser') askStorage()
  if (o.quiet) return
  nav.notify(where === 'cloud' ? `Moved “${c.name}” to the cloud` : `Moved “${c.name}” to this browser. Its viewer link no longer works.`)
}

export function setFolder(id, folder) {
  const c = lib.chars.find((x) => x.id === id) || (id === 'new' ? lib.draft : null)
  if (!c) return
  c.folder = folder
  if (folder && !folders.value.includes(folder)) lib.extraFolders.push(folder)
  lib.dlg = null
}

/* ---------- folders (one level, as in Pathbuilder) ---------- */
export const folderTaken = (name, except) => !!name && name !== except && folders.value.some((f) => f.toLowerCase() === name.toLowerCase())
export function createFolder(name) {
  name = name.trim(); if (!name || folderTaken(name)) return false
  lib.extraFolders.push(name); lib.dlg = null; return true
}
export function renameFolder(old, name) {
  name = name.trim(); if (!name || folderTaken(name, old)) return false
  for (const c of lib.chars) if (c.folder === old) c.folder = name
  if (lib.draft?.folder === old) lib.draft.folder = name
  lib.extraFolders = lib.extraFolders.map((f) => (f === old ? name : f))
  if (lib.view.folder === old) lib.view.folder = name
  lib.dlg = null; return true
}
// Deleting a folder never deletes characters: they move to No folder.
export function deleteFolder(name) {
  const n = lib.chars.filter((c) => c.folder === name).length
  for (const c of lib.chars) if (c.folder === name) c.folder = ''
  lib.extraFolders = lib.extraFolders.filter((f) => f !== name)
  if (lib.view.folder === name) lib.view.folder = '*'
  lib.dlg = null
  nav.notify(n ? `Deleted the folder “${name}”; its ${n} character${n === 1 ? '' : 's'} moved to No folder` : `Deleted the folder “${name}”`)
}

export function del(id) {
  const c = lib.chars.find((x) => x.id === id) || (id === 'new' ? lib.draft : null)
  if (!c) return
  lib.dlg = null
  const wasOpen = lib.openId === id
  if (id === 'new') lib.draft = null
  else lib.chars = lib.chars.filter((x) => x.id !== id)
  lib.openTabs = lib.openTabs.filter((t) => t !== id)
  if (wasOpen) { lib.dirty = false; nav.home({ deleted: true }) }
  nav.notify(`Deleted “${c.name || 'Unnamed character'}”`)
}

export function share(id) {
  const c = lib.chars.find((x) => x.id === id) || (id === 'new' ? lib.draft : null)
  lib.dlg = { kind: 'share', id: c?.id || 'new' }
}

export const viewerUrl = (c) => `${location.origin}/projects/critcrafter?c=${c.shareKey?.replace('…', '')}`

// #698: the import prototype (import-prototype/imp.js) registers what these do. The picker takes any character file or a backup.
export function pickFile(then) {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json'
  inp.onchange = () => { if (inp.files?.[0]) then(inp.files[0]) }
  inp.click()
}
export const importFromDisk = () => pickFile((f) => nav.importFile(f))
export const importChar = () => nav.importStart()
export const draftFrom = (o) => entry({ edited: Date.now(), ...o })
export const addEntry = (o) => { const c = entry({ edited: Date.now(), ...o, id: uid() }); lib.chars.push(c); return c }
export function freeName(n) { let k = 2; while (lib.chars.some((c) => c.name === `${n} (${k})`)) k++; return `${n} (${k})` }

// Export to disk: downloads the character in CritCrafter's own format (#681). Prototype: a stub file with the list's fields.
export function exportToDisk(id) {
  const c = lib.chars.find((x) => x.id === id); if (!c) return
  const doc = { format: 'critcrafter-character', schemaVersion: 1, id: c.id, prototype: 'PROTOTYPE stub, not the real format', details: { name: c.name }, choices: { class: c.cls, level: c.level, ancestry: c.ancestry, heritage: c.heritage, ...(id === lib.openId ? { inventory: { items: state.gear.map(nativeItem) } } : {}) } }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' }))
  a.download = `${c.name.replace(/[^\w\- ]+/g, '').trim() || 'character'}.critcrafter.json`
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  nav.notify(`Exported “${c.name}” to disk`)
}

// Prototype stand-ins for the next tickets.
export const exportChar = () => nav.notify('Export: native file, Pathbuilder JSON, backup. Its own prototype (#699).', 'info')
