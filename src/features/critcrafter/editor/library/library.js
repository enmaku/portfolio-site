// #695: the character library and the save model from the lifecycle decision (#694). Characters are kept in this browser
// (storage/characterStore.js). The cloud is still a toy (#752): a character "in the cloud" is one of this browser's that says so until
// the page is reloaded, so nothing is lost with it.
import { reactive, computed } from 'vue'
import { copyOf } from '../../engine/index.js'
import { browserStore } from '../storage/characterStore.js'
import { viewPath } from './paths.js'
import { storedFolders, storeFolders, devSamples } from './local.js'

const uid = () => crypto.randomUUID()
let store = browserStore
/** For tests: another place to keep characters. */
export function useStore(s) { store = s; open = null; running = null }
export const newShareKey = () => Math.random().toString(16).slice(2, 10)

// A row of the Library. `preset`: a toy character (an import, a viewer link) that opens from a sample; its first save makes it a real one.
function entry(o) {
  return { id: uid(), name: 'Unnamed character', cls: '', level: 1, ancestry: '', heritage: '', edited: Date.now(), where: 'browser', folder: '', preset: null, shareKey: null, autosave: true, ...o }
}
/** What a stored entry says, in a row's terms. */
function told({ id, savedAt, summary, meta }) {
  return { id, name: summary.name || 'Unnamed character', cls: summary.class, level: summary.level, ancestry: summary.ancestry, heritage: summary.heritage, edited: Date.parse(savedAt), folder: meta.folder || '', autosave: meta.autosave !== false }
}

export const lib = reactive({
  signedIn: false, // set by account.js from the site's sign-in
  ready: false, // the stored characters are listed
  chars: [],
  extraFolders: [], // folders made with "New folder" that have no characters yet
  // The open character: an entry id, or 'new' for one never saved (it lives only in the tab until the first Save).
  openId: null,
  draft: null, // the never-saved character's entry (name, preset) while openId === 'new'
  shared: null, // #709: the character a viewer link shows, open as 'shared'; never in chars
  dirty: false, // unsaved changes (Autosave off, or never saved)
  busy: false, // a save is going on
  saving: false, // and takes long enough to show
  saveFailed: '', // why the last save failed: 'cloud' (#697: offline, or no answer), 'full' or 'unavailable' (this browser); dirty stays on
  openTabs: [], // characters open as in-app tabs, in order (ids or 'new')
  dlg: null, // { kind, ...args } shared dialogs: firstSave, del, conflict, unsaved, folder, share, rename
  view: { sort: 'edited', search: '', folder: '*', where: '*' },
})

export const current = computed(() => (lib.openId === 'new' ? lib.draft : lib.openId === 'shared' ? lib.shared : lib.chars.find((c) => c.id === lib.openId) || null))
// Signed out, cloud characters stay listed but greyed, with "Sign in to open" (owner, #695).
export const visible = computed(() => lib.chars)
export const locked = (c) => c.where === 'cloud' && !lib.signedIn
export const folders = computed(() => [...new Set([...visible.value.map((c) => c.folder).filter(Boolean), ...lib.extraFolders])].sort())
export const whereLabel = (w) => (w === 'cloud' ? 'Cloud' : 'This browser')
export const whereIcon = (w) => (w === 'cloud' ? 'cloud' : 'computer')
export const classLine = (c) => (c.cls ? `${c.cls} ${c.level}` : `Level ${c.level}`)
export const subtitle = (c) => [classLine(c), !c.heritage || c.heritage === c.ancestry ? c.ancestry : `${c.ancestry} (${c.heritage})`].filter(Boolean).join(' · ')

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

/* ---------- hooks set by the editor root, account.js, imp.js and exp.js: open a character in the editor, or leave it ---------- */
export const nav = { open: () => {}, home: () => {}, notify: () => {}, write: () => null, table: () => null, saved: () => {}, cloudGate: () => true, cloudDown: () => false, importStart: () => {}, importFile: () => {}, share: () => {}, unfinished: () => 0, importing: () => false }
// #698: an import can't be saved until everything in its report is settled and nothing is flagged. The number of items left, or 0.
export const unfinished = computed(() => nav.unfinished())
// Until the first save after an import, Autosave waits: only the user's own save (Finish import or the save button) stores it.
export const importing = computed(() => nav.importing())
const refuse = () => nav.notify(`Finish the import to save this character. ${unfinished.value} item${unfinished.value === 1 ? '' : 's'} left.`, 'lock')

/* ---------- the stored characters ---------- */
// The open character: its id, and the revision it was read or last saved at, so a save can tell that another tab got there first.
let open = null
const revision = (id) => (open?.id === id ? open.revision : undefined)

/** What to tell the user when this browser can't keep a character. */
export const STORAGE_TEXT = {
  full: "This browser's storage is full. Free some space, or delete characters you don't need.",
  unavailable: "This browser doesn't let CritCrafter store anything here. A private window can do that.",
}
const storageText = (error) => STORAGE_TEXT[error?.code] || STORAGE_TEXT.unavailable

/** Bring the list up to date with what is stored: when the editor opens, and when the tab comes back into view. */
export async function refresh() {
  let stored
  try { stored = await store.list() } catch (error) {
    if (!lib.ready) nav.notify(storageText(error), 'info')
    lib.ready = true
    return
  }
  const ids = new Set(stored.map((e) => e.id))
  // Another tab may have deleted some. Toys, and the character that is open here, stay.
  const kept = lib.chars.filter((c) => ids.has(c.id) || c.preset || c.id === lib.openId)
  for (const e of stored) {
    const c = kept.find((x) => x.id === e.id)
    if (c) Object.assign(c, told(e)); else kept.push(entry(told(e)))
  }
  lib.chars = kept
  lib.ready = true
}
/** Started by the editor root. */
export function startLibrary() {
  if (!lib.ready) {
    lib.extraFolders = storedFolders()
    lib.chars = devSamples().map(entry)
  }
  refresh()
  const onShow = () => { if (document.visibilityState === 'visible') refresh() }
  document.addEventListener('visibilitychange', onShow)
  return () => document.removeEventListener('visibilitychange', onShow)
}
/** The stored { document, table } of a character that is being opened, or null when it is gone. */
export async function read(id) {
  await running
  const found = await store.load(id)
  open = found && { id, revision: found.entry.revision }
  return found
}
/** The store holds a character that isn't a stored one (yet). */
export function openedToy() { open = null }

function setMeta(c, meta) {
  Object.assign(c, meta)
  if (!c.preset) store.setMeta(c.id, meta).catch((error) => nav.notify(storageText(error), 'info'))
}
export function setAutosave(c, on) { setMeta(c, { autosave: on }); if (on && lib.dirty && c === current.value) save() }

/* ---------- actions ---------- */
// Leaving the open character (close, switch, new) with unsaved changes asks first. Autosave on and already saved: no question.
export function guard(then) {
  if (running) { running.then(() => guard(then)); return }
  if (lib.openId && lib.dirty) lib.dlg = { kind: 'unsaved', then }
  else then()
}
export function openChar(id) {
  const c = lib.chars.find((x) => x.id === id)
  // #697: a cloud character needs sign-in and a connection, unless its tab is already open.
  if (c && c.where === 'cloud' && !lib.openTabs.includes(id) && !nav.cloudGate(() => openChar(id), `Sign in to open “${c.name}”.`)) return
  guard(() => { lib.dirty = false; lib.saveFailed = ''; nav.open(id) })
}
// Library is a tab too; leaving a character for it asks first (the store can't keep a tab's edits).
export function goHome() { guard(() => { lib.dirty = false; nav.home() }) }
export function newChar() { guard(() => { lib.draft = entry({ name: '', preset: 'new' }); lib.dirty = true; nav.open('new') }) }
export function closeChar() { const id = lib.openId; guard(() => { lib.dirty = false; lib.openTabs = lib.openTabs.filter((t) => t !== id); nav.home({ closed: id }) }) }

let changes = 0 // counts edits, so a save knows whether there were more while it ran
export function markChanged() {
  const c = current.value
  if (!c || lib.openId === 'shared') return
  changes++
  lib.dirty = true
  if (lib.openId !== 'new' && c.autosave && !importing.value && lib.dlg?.kind !== 'conflict') save()
}

/**
 * Keep the table state of the open character, which isn't part of what Save saves: a stored one gets it at once. With edits unsaved, only
 * what play changed is written, so that no edit slips in beside the document. One that was never saved keeps it with its first save.
 */
export function keepPlay() {
  const c = current.value
  if (!c || c.preset || lib.openId === 'new' || lib.openId === 'shared') return
  const table = nav.table()
  if (!table) return
  store.setTable(c.id, lib.dirty ? { play: table.play } : table).catch((error) => nav.notify(storageText(error), 'info'))
}

let running = null // the save that is going on, with what was changed while it ran: a promise that never fails
/**
 * Save the open character where it lives; one that was never saved asks where first. Resolves to whether it is stored.
 * `force`: over whatever is there, after the user was told it changed.
 */
export async function save({ force = false } = {}) {
  const c = current.value
  if (!c || lib.openId === 'shared') return false
  if (running) { await running; return current.value === c && lib.dirty && !lib.dlg ? save({ force }) : !lib.dirty }
  if (unfinished.value) { refuse(); return false }
  if (lib.openId === 'new') { lib.dlg = { kind: 'firstSave' }; return false }
  if (c.rep) c.rep.finished = true
  return during(async () => {
    let stored
    do stored = await saveOnce(c, force); while (stored && current.value === c && lib.dirty && c.autosave)
    return stored
  })
}
async function saveOnce(c, force) {
  const at = changes
  const written = nav.write({ id: c.id, now: new Date().toISOString() })
  if (!written) return false
  try {
    // #697: a cloud save with no connection spins, then fails; the changes stay unsaved in the tab.
    if (c.where === 'cloud' && nav.cloudDown()) { await new Promise((r) => setTimeout(r, 900)); throw Object.assign(new Error('The cloud is out of reach'), { code: 'cloud' }) }
    const e = await store.save({ ...written, meta: { folder: c.folder, autosave: c.autosave } }, { expected: force ? undefined : revision(c.id) })
    Object.assign(c, told(e), { preset: null })
    if (current.value !== c) return true
    open = { id: c.id, revision: e.revision }
    nav.saved(written.document)
    Object.assign(lib, { saveFailed: '', dirty: changes !== at })
    return true
  } catch (error) {
    if (current.value !== c) { nav.notify(`Couldn't save “${c.name}”. ${storageText(error)}`, 'info'); return false }
    lib.dirty = true
    if (error.code === 'conflict') lib.dlg = { kind: 'conflict' }
    else { console.error(error); lib.saveFailed = error.code || 'unavailable' }
    return false
  }
}
async function during(work) {
  lib.busy = true
  const slow = setTimeout(() => { lib.saving = true }, 150)
  running = work().finally(() => { clearTimeout(slow); running = null; lib.busy = lib.saving = false })
  return running
}

/**
 * Save what is open as a new character, and go on editing that one. Resolves to its row, or null when it couldn't be stored: then the
 * user has been told and nothing has changed.
 */
export async function saveAsNew({ name, where = 'browser', folder = '', autosave = true, rep = null }) {
  await running
  const from = lib.openId
  const written = nav.write({ id: uid(), name: name.trim(), now: new Date().toISOString() })
  if (!written) return null
  const at = changes
  const e = await during(() => store.save({ ...written, meta: { folder, autosave } }, { expected: null }).catch((error) => { console.error(error); nav.notify(`Not saved. ${storageText(error)}`, 'info'); return null }))
  if (!e) return null
  const c = entry({ ...told(e), where, rep, shareKey: where === 'cloud' ? newShareKey() : null })
  lib.chars.push(c)
  askStorage()
  if (lib.openId !== from) return lib.chars.at(-1) // the user went elsewhere meanwhile
  open = { id: c.id, revision: e.revision }
  nav.saved(written.document)
  Object.assign(lib, { dirty: changes !== at, saveFailed: '' })
  return lib.chars.at(-1)
}
const becomes = (from, id) => { lib.openTabs = lib.openTabs.map((t) => (t === from ? id : t)) }

// First save: the user picks where it lives. Cloud needs sign-in (the sign-in screens are #697).
export async function firstSave(where, name) {
  if (lib.busy) return
  if (where === 'cloud' && !nav.cloudGate(() => firstSave(where, name), 'Sign in to save to the cloud.')) return
  const d = lib.draft
  const c = await saveAsNew({ name, where, folder: d.folder, rep: d.rep && { ...d.rep, finished: true } })
  if (!c) return
  lib.dlg = null
  if (lib.openId === 'new') { becomes('new', c.id); lib.draft = null; nav.open(c.id, { replace: true, keep: true }) }
  if (lib.dirty) save()
  nav.notify(where === 'cloud' ? `Saved “${c.name}” to the cloud` : `Saved “${c.name}” in this browser`)
}

/** Ask the browser not to clear the characters when it runs low on space. It may ask the user, or decide by itself. */
let asked = false
export function askStorage() {
  if (asked) return
  asked = true
  globalThis.navigator?.storage?.persist?.().catch(() => {})
}

/** The open character, or the stored one with this id, as another character. */
export async function saveAsCopy(id) {
  const src = id ? lib.chars.find((c) => c.id === id) : current.value
  if (!src || lib.busy) return
  if (id) return duplicate(src)
  if (unfinished.value) { refuse(); return }
  if (src === lib.draft) { lib.dlg = { kind: 'firstSave' }; return }
  return keepCopy(src, src.where, (c) => `Saved as “${c.name}”; you are now editing the copy`)
}
// #697: the way out of a failed cloud save. The copy lives in this browser; the cloud character keeps its last saved state.
export function saveCopyInBrowser() {
  const src = current.value; if (!src) return
  return keepCopy(src, 'browser', (c) => `Saved “${c.name}” in this browser; you are now editing the copy`)
}
async function keepCopy(src, where, say) {
  const c = await saveAsNew({ name: `${src.name} (copy)`, where, folder: src.folder, autosave: src.autosave, rep: src.rep && { ...src.rep, finished: true } })
  if (!c) return
  lib.dlg = null
  if (current.value === src) nav.open(c.id, { keep: true })
  if (lib.dirty) save()
  nav.notify(say(c))
}
async function duplicate(src) {
  const name = `${src.name} (copy)`
  let c
  if (src.preset) c = addEntry({ ...src, name, edited: Date.now(), shareKey: src.where === 'cloud' ? newShareKey() : null })
  else {
    await running
    try {
      const { document, table } = await store.load(src.id)
      const e = await store.save({ document: copyOf(document, { id: uid(), name, now: new Date().toISOString() }), table, meta: { folder: src.folder, autosave: src.autosave } }, { expected: null })
      c = addEntry({ ...told(e), where: src.where, shareKey: src.where === 'cloud' ? newShareKey() : null })
    } catch (error) { nav.notify(`Not duplicated. ${storageText(error)}`, 'info'); return }
  }
  nav.notify(`Duplicated as “${c.name}”`)
}

export function move(id, where, o = {}) {
  const c = lib.chars.find((x) => x.id === id)
  if (!c) return
  if (!nav.cloudGate(() => move(id, where), `Sign in to move “${c.name}” to the cloud.`)) return
  c.where = where
  c.shareKey = where === 'cloud' ? newShareKey() : null
  if (where === 'browser') askStorage()
  if (o.quiet) return
  nav.notify(where === 'cloud' ? `Moved “${c.name}” to the cloud` : `Moved “${c.name}” to this browser. Its viewer link no longer works.`)
}

export function setFolder(id, folder) {
  const c = lib.chars.find((x) => x.id === id) || (id === 'new' ? lib.draft : null)
  if (!c) return
  setMeta(c, { folder })
  if (folder && !folders.value.includes(folder)) keepFolders([...lib.extraFolders, folder])
  lib.dlg = null
}
function keepFolders(names) { lib.extraFolders = names; storeFolders(names) }

/* ---------- folders (one level, as in Pathbuilder) ---------- */
export const folderTaken = (name, except) => !!name && name !== except && folders.value.some((f) => f.toLowerCase() === name.toLowerCase())
export function createFolder(name) {
  name = name.trim(); if (!name || folderTaken(name)) return false
  keepFolders([...lib.extraFolders, name]); lib.dlg = null; return true
}
export function renameFolder(old, name) {
  name = name.trim(); if (!name || folderTaken(name, old)) return false
  for (const c of lib.chars) if (c.folder === old) setMeta(c, { folder: name })
  if (lib.draft?.folder === old) lib.draft.folder = name
  keepFolders(lib.extraFolders.map((f) => (f === old ? name : f)))
  if (lib.view.folder === old) lib.view.folder = name
  lib.dlg = null; return true
}
// Deleting a folder never deletes characters: they move to No folder.
export function deleteFolder(name) {
  const n = lib.chars.filter((c) => c.folder === name).length
  for (const c of lib.chars) if (c.folder === name) setMeta(c, { folder: '' })
  keepFolders(lib.extraFolders.filter((f) => f !== name))
  if (lib.view.folder === name) lib.view.folder = '*'
  lib.dlg = null
  nav.notify(n ? `Deleted the folder “${name}”; its ${n} character${n === 1 ? '' : 's'} moved to No folder` : `Deleted the folder “${name}”`)
}

export async function del(id) {
  const c = lib.chars.find((x) => x.id === id) || (id === 'new' ? lib.draft : null)
  if (!c) return
  lib.dlg = null
  if (id === 'new') { lib.draft = null; drop([id]) } else if (!await erase([id])) return
  nav.notify(`Deleted “${c.name || 'Unnamed character'}”`)
}
/** Delete characters for good. False when the browser refused; then they are still there. */
export async function erase(ids) {
  await running
  try { await Promise.all(ids.map((id) => store.remove(id))) } catch (error) { nav.notify(`Not deleted. ${storageText(error)}`, 'info'); return false }
  drop(ids)
  return true
}
function drop(ids) {
  const wasOpen = ids.includes(lib.openId)
  lib.chars = lib.chars.filter((x) => !ids.includes(x.id))
  lib.openTabs = lib.openTabs.filter((t) => !ids.includes(t))
  if (wasOpen) { Object.assign(lib, { dirty: false, saveFailed: '' }); open = null; nav.home({ deleted: true }) }
}

export function share(id) { nav.share(charId(id)) } // #699: exporting/exp.js
const charId = (id) => (lib.chars.some((x) => x.id === id) ? id : 'new')

export const viewerUrl = (c) => `${location.origin}${viewPath(c.shareKey)}`

// #698: importing/imp.js registers what these do. The picker takes any character file or a backup.
export function pickFile(then) {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json'
  inp.onchange = () => { if (inp.files?.[0]) then(inp.files[0]) }
  inp.click()
}
export const importFromDisk = () => pickFile((f) => nav.importFile(f))
export const importChar = () => nav.importStart()
export const draftFrom = (o) => entry(o)
export const addEntry = (o) => { lib.chars.push(entry({ ...o, id: o.preset ? uid() : o.id || uid() })); return lib.chars.at(-1) }
export function freeName(n) { let k = 2; while (lib.chars.some((c) => c.name === `${n} (${k})`)) k++; return `${n} (${k})` }
