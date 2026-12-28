// #695: the character library and the save model from the lifecycle decision (#694). A character is kept in this browser or in the
// cloud: two stores with one interface (storage/characterStore.js, storage/cloudStore.js), picked by the row's `where`.
import { reactive, computed, watch } from 'vue'
import { copyOf } from '../../engine/index.js'
import { browserStore, characterStore, StorageError } from '../storage/characterStore.js'
import { copyTable } from '../storage/copyTable.js'
import { moveCharacter, finishMoves, unsettled } from '../storage/moveCharacter.js'
import { viewPath } from './paths.js'
import { storedFolders, storeFolders, storedCloudRows, storeCloudRows } from './local.js'

const uid = () => crypto.randomUUID()
let browser = browserStore
let cloud = null // the signed-in user's, once their email is confirmed (account.js)
let owner = '' // whose cloud characters are listed; kept after a sign-out, when they stay greyed
const noCloud = characterStore(async () => { throw new StorageError('cloud') })
const storeFor = (where) => (where === 'cloud' ? cloud || noCloud : browser)
const storeOf = (id) => storeFor(lib.chars.find((c) => c.id === id)?.where)
/** For tests: other places to keep characters. */
export function useStore(forBrowser, forCloud = null) { browser = forBrowser; cloud = forCloud; owner = ''; open = null; running = null; lib.held = null; asked = false; away.clear(); moving.clear() }

/** Who is signed in (null: nobody), and their cloud (null too until the email is confirmed). Lists what is in it. */
export async function useCloud(store, uid = null) {
  cloud = store
  if (uid && uid !== owner) {
    // Another account's: they go, except those that are open with something to lose.
    const gone = owner ? lib.chars.filter((c) => c.where === 'cloud' && !c.preset && !lib.unsaved.includes(c.id) && !(c.id === lib.openId && lib.dirty)) : []
    for (const c of gone) closeNow(c.id)
    if (gone.some((c) => c.id === lib.openId)) { lib.openId = null; nav.home({ deleted: true }) }
    lib.chars = lib.chars.filter((c) => !gone.includes(c))
    owner = uid
    lib.cloudReady = !store
  }
  // Signed out: cloud characters in other tabs close, unless there is something to lose. The one on screen: useOpenCharacter.js.
  if (!uid) for (const t of [...lib.openTabs]) if (t !== lib.openId && !lib.unsaved.includes(t) && entryOf(t)?.where === 'cloud') closeNow(t)
  if (!store) { lib.cloudReady = true; return }
  try { await refreshCloud() } finally { if (store === cloud) lib.cloudReady = true }
}

/* ---------- names (#1055) ---------- */
export const UNNAMED = 'Unnamed character'
/** The row's own name, or ''. The editor's is the newest: nav.name() for the one on screen, `live` for one put away unsaved. */
function ownName(row) {
  const name = (row === current.value && lib.held === lib.openId ? nav.name() : null) ?? row.live ?? row.name
  return name === UNNAMED ? '' : name
}
/** What a character is called in tabs, lists, the sheet and dialogs: unnamed ones are numbered when there are several. */
export function characterName(row) {
  const own = ownName(row)
  if (own) return own
  const all = [...lib.chars, ...Object.values(lib.drafts), ...(lib.shared && lib.openTabs.includes('shared') ? [lib.shared] : [])]
    .filter((c) => !ownName(c)).sort((a, b) => (a.no ?? Infinity) - (b.no ?? Infinity))
  const i = all.indexOf(row)
  return all.length > 1 && i >= 0 ? `${UNNAMED} ${i + 1}` : UNNAMED
}
/** The same, by tab or row id. */
export const displayName = (id) => (entryOf(id) ? characterName(entryOf(id)) : UNNAMED)

let made = 0 // rows in the order they were made, which is what unnamed ones are numbered by
// A row of the Library. `preset`: a toy character (an import, a viewer link) that opens from a sample; its first save makes it a real one.
function entry(o) {
  return { id: uid(), name: UNNAMED, cls: '', level: 1, ancestry: '', heritage: '', edited: Date.now(), where: 'browser', folder: '', preset: null, shareKey: null, autosave: true, ...o, no: ++made }
}
/** What a stored entry says, in a row's terms. */
function told({ id, savedAt, summary, meta }) {
  return { id, name: summary.name || UNNAMED, cls: summary.class, level: summary.level, ancestry: summary.ancestry, heritage: summary.heritage, edited: Date.parse(savedAt), folder: meta.folder || '', autosave: meta.autosave !== false, shareKey: meta.shareKey || null, pathbuilderId: meta.pathbuilderId || null }
}
/** What is stored beside a character, as a save gives it. The Pathbuilder id never goes into the document. */
const metaOf = ({ folder, autosave, pathbuilderId }) => ({ folder, autosave, ...(pathbuilderId && { pathbuilderId }) })

export const lib = reactive({
  signedIn: false, // set by account.js from the site's sign-in
  ready: false, // the characters in this browser are listed
  cloudReady: false, // and the cloud ones, or it is known that they can't be
  chars: [],
  extraFolders: [], // folders made with "New folder" that have no characters yet
  // The open character: an entry id, or a draft id ('new', 'new-2', …) for one never saved (it lives only in its tab until the first Save).
  openId: null,
  drafts: {}, // the never-saved characters' entries (name, preset), by tab id
  shared: null, // #709: the character a viewer link shows, open as 'shared'; never in chars
  dirty: false, // unsaved changes since the character was created or last saved: creating one is not a change (#844)
  busy: false, // a save is going on
  saving: false, // and takes long enough to show
  saveFailed: '', // why the last save failed: 'cloud' (#697: offline, or no answer), 'full' or 'unavailable' (this browser); dirty stays on
  openTabs: [], // characters open as in-app tabs, in order (ids, draft ids or 'shared')
  unsaved: [], // tabs that aren't on screen and have unsaved changes
  held: null, // the tab whose character the editor's store holds
  locks: {}, // #759: tabs of characters saved by newer rules: 'reload' (not opened until then) or 'readonly' (nothing is kept)
  picked: [], // rows ticked in the Library
  dlg: null, // { kind, ...args } shared dialogs: firstSave, del, conflict, unsaved, folder, share, rename
  view: { sort: 'edited', search: '', folder: '*', where: '*' },
})

export const isDraft = (id) => /^new(-\d+)?$/.test(id || '')
/** The row behind a tab. */
export const entryOf = (id) => (id === 'shared' ? lib.shared : isDraft(id) ? lib.drafts[id] : lib.chars.find((c) => c.id === id)) || null
export const current = computed(() => entryOf(lib.openId))
// Signed out, cloud characters stay listed but greyed, with "Sign in to open" (owner, #695).
export const visible = computed(() => lib.chars)
/** The open character can't be changed: it was saved by newer rules (release/release.js). */
const frozen = () => !!lib.locks[lib.openId]
export const locked = (c) => c.where === 'cloud' && !lib.signedIn
// #848: a ticked row that can no longer be selected (signed out, the cloud ones greyed) keeps no tick: a disabled tick with no
// selection bar over it says something is picked while nothing is.
const unpickable = computed(() => lib.picked.filter((id) => lib.chars.some((c) => c.id === id && locked(c))))
watch(unpickable, (gone) => { if (gone.length) lib.picked = lib.picked.filter((id) => !gone.includes(id)) }, { flush: 'sync' })
// Folders with the same name are one folder, case ignored: two computers may each have made it (#695).
export const sameFolder = (a, b) => a.toLowerCase() === b.toLowerCase()
export const folders = computed(() => {
  const names = [...visible.value.map((c) => c.folder).filter(Boolean), ...lib.extraFolders]
  return names.filter((n, i) => names.findIndex((m) => sameFolder(m, n)) === i).sort()
})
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

/** The Search box's text. Its Clear sends null (Quasar's clearable), which froze the list on null.trim() (#839). */
export function setSearch(text) { lib.view.search = typeof text === 'string' ? text : '' }

export const listed = computed(() => {
  const v = lib.view; const q = (v.search || '').trim().toLowerCase()
  let xs = visible.value.filter((c) => (v.folder === '*' || sameFolder(c.folder, v.folder)) && (v.where === '*' || c.where === v.where) &&
    (!q || [characterName(c), classLine(c), `Level ${c.level}`, c.ancestry, c.heritage, c.folder].join(' ').toLowerCase().includes(q)))
  const by = { edited: (a, b) => b.edited - a.edited, name: (a, b) => characterName(a).localeCompare(characterName(b)), level: (a, b) => b.level - a.level || characterName(a).localeCompare(characterName(b)), cls: (a, b) => a.cls.localeCompare(b.cls) || characterName(a).localeCompare(characterName(b)) }
  return [...xs].sort(by[v.sort])
})

// A folder can go while the table shows it (its last character deleted in another tab): show All characters instead.
watch(folders, (now) => {
  const v = lib.view.folder
  if (v !== '*' && v !== '' && !now.some((f) => sameFolder(f, v))) lib.view.folder = '*'
})

/* ---------- hooks set by the editor root, account.js, imp.js and exp.js: open a character in the editor, or leave it ---------- */
export const nav = { checkRelease: () => {}, newerRules: () => false, open: () => {}, home: () => {}, notify: () => {}, write: () => null, table: () => null, name: () => null, saved: () => {}, cloudGate: () => true, cloudDown: () => false, importStart: () => {}, keep: () => null, resume: () => {}, importFile: () => {}, share: () => {}, unfinished: () => 0, importing: () => false }
// #698: an import can't be saved until everything in its report is settled and nothing is flagged. The number of items left, or 0.
export const unfinished = computed(() => nav.unfinished())
// Until the first save after an import, Autosave waits: only the user's own save (Finish import or the save button) stores it.
export const importing = computed(() => nav.importing())
const refuse = () => nav.notify(`Finish the import to save this character. ${unfinished.value} item${unfinished.value === 1 ? '' : 's'} left.`, 'lock')

/* ---------- the stored characters ---------- */
// The open character: its id, and the revision it was read or last saved at, so a save can tell that another tab got there first.
let open = null
const revision = (id) => (open?.id === id ? open.revision : undefined)

/** What to tell the user when a character can't be kept. */
export const STORAGE_TEXT = {
  cloud: "The cloud didn't answer.",
  limit: 'Your account holds 100 characters in the cloud, and it is full. Delete one, or save in this browser.',
  'too-large': 'This character is over 256 KB, too big for the cloud. Save it in this browser.',
  full: "This browser's storage is full. Free some space, or delete characters you don't need.",
  unavailable: "This browser doesn't let CritCrafter store anything here. A private window can do that.",
}
const storageText = (error) => STORAGE_TEXT[error?.code] || STORAGE_TEXT.unavailable
// #970: Autosave stores the character's own changes; table state (keepPlay) is kept beside it as it happens, whatever
// Autosave says. The setting and the save button say so, so turning Autosave off is not read as freezing the session.
export const TABLE_STATE_KEPT = 'table state (HP, conditions, slots) is kept as it happens'

/** #973: how a save that failed is put to the user: the red Save button and the unsaved-changes question say it alike. */
export const saveFailure = computed(() => ({
  title: current.value?.where === 'cloud' ? "Couldn't save to the cloud" : "Couldn't save in this browser",
  why: lib.saveFailed !== 'cloud' ? STORAGE_TEXT[lib.saveFailed] || STORAGE_TEXT.unavailable
    : !lib.signedIn ? 'Sign in to save to the cloud.' : nav.cloudDown() ? "You're offline." : "The cloud didn't answer.",
}))

/** Bring the list up to date with what is stored: when the editor opens, and when the tab comes back into view. */
export async function refresh() {
  const had = rowIds()
  try { takeList('browser', await browser.list(), had) } catch (error) {
    if (!lib.ready) nav.notify(storageText(error), 'info')
  }
  lib.ready = true
  await refreshCloud()
}
async function refreshCloud() {
  const from = cloud
  if (!from) return
  let had = rowIds()
  if (await finishMoves({ browser, cloud: from, owner, skip: (id) => moving.has(id) })) {
    try { takeList('browser', await browser.list(), had) } catch (error) { console.error(error) }
    had = rowIds()
  }
  let stored
  try { stored = await from.list() } catch (error) { console.error(error); nav.notify(`Couldn't list your cloud characters. ${storageText(error)}`, 'info'); return }
  if (from === cloud) takeList('cloud', stored, had)
}
const rowIds = () => new Set(lib.chars.map((c) => c.id))
/** One store's list, into the rows. `had`: the rows there were when it was asked for; a newer one isn't in it. */
function takeList(where, stored, had) {
  const ids = new Set(stored.map((e) => e.id))
  // Another tab may have deleted some. Toys, and the character that is open here, stay.
  const gone = lib.chars.filter((c) => c.where === where && had.has(c.id) && !ids.has(c.id) && !c.preset && c.id !== lib.openId && !lib.unsaved.includes(c.id) && !moving.has(c.id))
  for (const c of gone) closeNow(c.id)
  lib.chars = lib.chars.filter((c) => !gone.includes(c))
  for (const e of stored) {
    if (moving.has(e.id)) continue
    const c = lib.chars.find((x) => x.id === e.id)
    if (c) Object.assign(c, told(e), { where })
    else lib.chars.push(entry({ ...told(e), where }))
  }
}
/**
 * Keep the cloud rows' summaries in this browser, and list the kept ones: signed out they stay in the Library, greyed (#694).
 * Returns the function that stops keeping them.
 */
export function startSummaries() {
  if (!owner && !lib.ready && !lib.chars.length) {
    const kept = storedCloudRows()
    owner = kept.uid
    lib.chars = kept.rows.map((row) => entry({ ...row, where: 'cloud' }))
  }
  const rows = () => JSON.stringify(lib.chars.filter((c) => c.where === 'cloud' && !c.preset).map(({ id, name, cls, level, ancestry, heritage, edited, folder }) => ({ id, name, cls, level, ancestry, heritage, edited, folder })))
  return watch(rows, (now) => { if (owner) storeCloudRows(owner, JSON.parse(now)) })
}
/** Started by the editor root. */
export function startLibrary() {
  if (!lib.ready) lib.extraFolders = storedFolders()
  const stopSummaries = startSummaries()
  refresh()
  const onShow = () => { if (document.visibilityState === 'visible') refresh() }
  document.addEventListener('visibilitychange', onShow)
  // Never removed: unsaved tabs are kept while the user is on another page of the site.
  globalThis.window?.addEventListener('beforeunload', warnUnsaved)
  return () => { stopSummaries(); document.removeEventListener('visibilitychange', onShow) }
}
const warnUnsaved = (e) => { if (lib.dirty || lib.unsaved.length) { e.preventDefault(); e.returnValue = '' } }

/* ---------- for the backup (backup.js): by place, not by row ---------- */
export const hasCloud = () => !!cloud
export async function storedList(where) { await running; return storeFor(where).list() }
export async function storedAt(where, id) { await running; return storeFor(where).load(id) }
/** Store a restored document, and list it. `folder` left out: the stored one stays, as does everything else beside the character. */
export async function putStored(where, document, { folder, expected }) {
  await running
  const e = await storeFor(where).save({ document, ...(folder !== undefined && { meta: { folder } }) }, { expected })
  const row = lib.chars.find((c) => c.id === e.id)
  if (row) Object.assign(row, told(e), { where, preset: null, file: null })
  else lib.chars.push(entry({ ...told(e), where }))
  if (where === 'browser') askStorage()
}

/* ---------- tabs: each keeps its character, its undo and its unsaved changes while another is on screen ---------- */
// tab id → { memo, revision, dirty, saveFailed, pending, saved }. `pending`: what a save of the unsaved changes would write, so
// that it can be made without showing the tab (saveAway). `saved`: what such a save wrote, to tell the editor when it is back.
const away = new Map()
/** The store now holds the character of this tab. */
export function hold(id) { lib.held = id }
/** Put away what is on screen, before `next` (nothing, for the Library) takes its place. */
export function shelve(next) {
  if (!lib.held || lib.held === next) return
  const id = lib.held
  const row = entryOf(id)
  const pending = lib.dirty && row && !isDraft(id) && !row.preset && !lib.locks[id] && !unfinished.value && !importing.value ? nav.write({ id, now: new Date().toISOString() }) : null
  lib.held = null
  const name = nav.name()
  if (row && name != null && (lib.dirty || isDraft(id) || row.preset)) row.live = name
  else delete row?.live
  away.set(id, { memo: nav.keep(), revision: revision(id), dirty: lib.dirty, saveFailed: lib.saveFailed, pending })
  if (lib.dirty) lib.unsaved.push(id)
  Object.assign(lib, { dirty: false, saveFailed: '' })
}
/**
 * What puts a tab's character back as it was left: a function to call, or null when the tab has to be loaded. That is so when it was
 * never put away, and when the stored character has changed since and there is nothing unsaved to keep.
 */
export async function unshelve(id) {
  await running
  const was = away.get(id)
  if (!was) return null
  // A store that can't be asked (the cloud, offline) leaves the tab as it was.
  if (!was.dirty && was.revision && (await storeOf(id).load(id).then((found) => found?.entry.revision, () => was.revision)) !== was.revision) { forget(id); return null }
  return () => {
    forget(id)
    nav.resume(was.memo)
    if (was.saved) nav.saved(was.saved)
    lib.held = id
    open = was.revision ? { id, revision: was.revision } : null
    Object.assign(lib, { dirty: was.dirty, saveFailed: was.saveFailed })
    if (lib.closing === id) { lib.closing = null; closeTab(id) }
  }
}
/** Has a tab that isn't on screen something a save would write? */
export const canSaveAway = (id) => !!away.get(id)?.pending
/** Save the unsaved changes of a tab that isn't on screen. Resolves to whether they are stored; if not, the tab keeps them. */
export async function saveAway(id) {
  while (running) await running
  const was = away.get(id)
  const c = entryOf(id)
  if (!was?.pending || !c) return false
  nav.checkRelease()
  return during(async () => {
    try {
      const e = await storeFor(c.where).save({ ...was.pending, meta: metaOf(c) }, { expected: was.revision })
      Object.assign(c, told(e))
      delete c.live
      Object.assign(was, { revision: e.revision, dirty: false, saveFailed: '', saved: was.pending.document, pending: null })
      lib.unsaved = lib.unsaved.filter((t) => t !== id)
      return true
    } catch (error) {
      console.error(error)
      // A conflict is for the user to settle, when the tab is next saved: no retry.
      was.saveFailed = error.code === 'conflict' ? '' : error.code || 'unavailable'
      return false
    }
  })
}
/** #697: make the cloud saves that failed for want of an answer. Called on reconnecting, and every so often after. */
export async function retryFailed() {
  if (!cloud || running) return
  if (unsettled(owner)) await refresh()
  if (lib.saveFailed === 'cloud' && current.value?.where === 'cloud' && !lib.dlg && !unfinished.value) await save()
  for (const [id, was] of [...away]) if (was.saveFailed === 'cloud' && entryOf(id)?.where === 'cloud') await saveAway(id)
}
/** Drop what a tab keeps: it is closing, or its character is being replaced. */
export function forget(id) {
  away.delete(id)
  delete entryOf(id)?.live
  lib.unsaved = lib.unsaved.filter((t) => t !== id)
  if (lib.held === id) { lib.held = null; Object.assign(lib, { dirty: false, saveFailed: '' }) }
}
/** Take a tab off the strip, without asking. */
export function closeNow(id) {
  forget(id)
  delete lib.locks[id]
  // A file that replaced it and was never saved is given up with the tab.
  const row = lib.chars.find((c) => c.id === id)
  if (row) { row.file = null; if (row.rep && !row.rep.finished) row.rep = null } // so is an import that was never finished
  delete lib.drafts[id]
  lib.openTabs = lib.openTabs.filter((t) => t !== id)
}

/** The stored { document, table } of a character that is being opened, or null when it is gone. */
export async function read(id) {
  await running
  const found = await storeOf(id).load(id)
  open = found && { id, revision: found.entry.revision }
  return found
}
/** The stored { document, table, entry } of a character, or null; what is open stays as it is. */
export async function peek(id) {
  await running
  return storeOf(id).load(id)
}
/** The store holds a character that isn't a stored one (yet). */
export function openedToy() { open = null }

function setMeta(c, meta) {
  Object.assign(c, meta)
  if (!c.preset) storeFor(c.where).setMeta(c.id, meta).catch((error) => nav.notify(storageText(error), 'info'))
}
export function setAutosave(c, on) { setMeta(c, { autosave: on }); if (on && lib.dirty && c === current.value) save() }

/* ---------- actions ---------- */
// A save that is going on is waited for before the screen changes, so it lands on the character it came from.
const afterSave = (then) => { if (running) running.then(() => afterSave(then)); else then() }
/** Ask about unsaved changes before `then` throws away what is on screen. */
export function guard(then) {
  afterSave(() => {
    if (lib.openId && lib.dirty) lib.dlg = { kind: 'unsaved', then }
    else then()
  })
}
/** The question's "Don't save": throw the changes away and go on. */
export function discardUnsaved() {
  const asked = lib.dlg
  if (asked?.kind !== 'unsaved') return
  // A replacing import that was never saved is dropped; the stored character is untouched.
  if (importing.value && !isDraft(lib.openId)) { Object.assign(current.value, { rep: null, preset: null, file: null }); forget(lib.openId) }
  lib.dlg = null; lib.dirty = false; asked.then()
}
/**
 * The question's "Save": store the changes, then go on. One that can't be stored keeps the question open and says why (#973):
 * it used to close as if the tab had, leaving the tab open with nothing said about the save that failed.
 */
export async function saveUnsaved() {
  const asked = lib.dlg
  if (asked?.kind !== 'unsaved') return false
  if (isDraft(lib.openId)) { lib.dlg = { kind: 'firstSave' }; return false }
  lib.dlg = null // answered, so the save can run: an open question would be taken for one in progress
  if (!await save()) {
    // A conflict has its own question; anything else keeps this one, saying why when there is why to tell.
    if (!lib.dlg) lib.dlg = { kind: 'unsaved', then: asked.then, ...(lib.saveFailed && { failed: true }) }
    return false
  }
  lib.dlg = null; lib.dirty = false; asked.then()
  return true
}
export function openChar(id) {
  const c = lib.chars.find((x) => x.id === id)
  // #697: a cloud character needs sign-in and a connection, unless its tab is already open.
  if (c && c.where === 'cloud' && !lib.openTabs.includes(id) && !nav.cloudGate(() => openAfterSignIn(id, characterName(c)), `Sign in to open “${characterName(c)}”.`)) return
  lib.closing = null
  afterSave(() => nav.open(id))
}
/** #979: signing in with another account drops its rows, so the one asked for is gone: say so instead of opening nothing. */
function openAfterSignIn(id, name) {
  if (!lib.chars.some((x) => x.id === id)) { nav.notify(`“${name}” isn't in the account you signed in with.`, 'info'); return }
  openChar(id)
}
// Library is a tab too.
export function goHome() { afterSave(() => nav.home()) }
/**
 * The address decides what is open: the character's tab, or the Library. False for an address the editor can't stay on: an id
 * this browser doesn't have, which is said as it lands on the Library (#998), or a viewer link with nothing readable in it yet.
 */
export function opensAddress(id) {
  const c = entryOf(id)
  lib.openId = c ? id : null
  if (c && !lib.openTabs.includes(id)) lib.openTabs.push(id)
  if (!id || c) return true
  if (id !== 'shared') nav.notify("Couldn't open this character. It isn't in this browser.", 'info')
  return false
}
/** A tab for a character that has never been saved. Nothing was done to it yet, so it has no unsaved changes: `isDraft` asks where to save. */
export function openDraft(o) {
  afterSave(() => {
    let n = 1
    const next = () => (n === 1 ? 'new' : `new-${n}`)
    while (lib.drafts[next()]) n++
    shelve()
    lib.drafts[next()] = entry(o)
    nav.open(next())
  })
}
// #1054: one made while a folder is selected is filed in it; "All characters" ('*') and "No folder" ('') file it nowhere.
export function newChar() { openDraft({ name: '', preset: 'new', folder: lib.view.folder === '*' ? '' : lib.view.folder }) }
// Closing a tab with unsaved changes shows it and asks. Autosave on and already saved: no question.
export function closeTab(id) {
  if (id !== lib.openId) {
    if (!lib.unsaved.includes(id)) { closeNow(id); return }
    openChar(id)
    lib.closing = id // asked once it is on screen (unshelve)
    return
  }
  guard(() => { closeNow(id); nav.home({ closed: id }) })
}
export function closeChar() { closeTab(lib.openId) }

let changes = 0 // counts edits, so a save knows whether there were more while it ran
export function markChanged() {
  const c = current.value
  if (!c || lib.openId === 'shared' || frozen()) return
  changes++
  lib.dirty = true
  if (!isDraft(lib.openId) && c.autosave && !importing.value && lib.dlg?.kind !== 'conflict') save()
}

/**
 * Keep the table state of the open character, which isn't part of what Save saves: a stored one gets it at once. With edits unsaved, only
 * what play changed is written, so that no edit slips in beside the document. One that was never saved keeps it with its first save, so
 * play marks it as having something to lose (#844).
 */
export function keepPlay() {
  const c = current.value
  if (!c || lib.openId === 'shared' || frozen()) return
  if (isDraft(lib.openId)) { markChanged(); return }
  if (c.preset) return
  const table = nav.table()
  if (!table) return
  storeFor(c.where).setTable(c.id, lib.dirty ? { play: table.play } : table).catch((error) => nav.notify(storageText(error), 'info'))
}

let running = null // the save that is going on, with what was changed while it ran: a promise that never fails
/**
 * Save the open character where it lives; one that was never saved asks where first. Resolves to whether it is stored.
 * `force`: over whatever is there, after the user was told it changed.
 */
export async function save({ force = false } = {}) {
  const c = current.value
  if (!c || lib.openId === 'shared' || frozen()) return false
  if (running) { await running; return current.value === c && lib.dirty && !lib.dlg ? save({ force }) : !lib.dirty }
  if (unfinished.value) { refuse(); return false }
  if (isDraft(lib.openId)) {
    // Nothing is loaded to write: asking where to save a character that never arrived goes nowhere (#987).
    if (lib.held !== lib.openId) { nav.notify("This character hasn't loaded, so there is nothing to save.", 'info'); return false }
    lib.dlg = { kind: 'firstSave' }; return false
  }
  if (c.rep) c.rep.finished = true
  return during(async () => {
    let stored
    do stored = await saveOnce(c, force); while (stored && current.value === c && lib.dirty && c.autosave)
    return stored
  })
}
async function saveOnce(c, force) {
  nav.checkRelease()
  const at = changes
  const written = nav.write({ id: c.id, now: new Date().toISOString() })
  if (!written) return false
  try {
    // #759: "Overwrite" never puts older rules over a character that newer ones have saved since.
    if (force && nav.newerRules((await storeFor(c.where).load(c.id))?.document)) {
      nav.notify(`Not saved. “${characterName(c)}” was saved with newer rules. Reload to open it.`, 'info')
      return false
    }
    // #697: with no connection, don't wait for Firestore to give up. The changes stay unsaved in the tab.
    if (c.where === 'cloud' && nav.cloudDown()) throw new StorageError('cloud')
    const e = await storeFor(c.where).save({ ...written, meta: metaOf(c) }, { expected: force ? undefined : revision(c.id) })
    Object.assign(c, told(e), { preset: null, file: null })
    if (current.value !== c) return true
    open = { id: c.id, revision: e.revision }
    nav.saved(written.document)
    Object.assign(lib, { saveFailed: '', dirty: changes !== at })
    return true
  } catch (error) {
    if (current.value !== c) { nav.notify(`Couldn't save “${characterName(c)}”. ${storageText(error)}`, 'info'); return false }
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
 * user has been told and nothing has changed. `copy`: a copy of a character, stored with no table state; follow with `goOnWith`.
 */
export async function saveAsNew({ name, where = 'browser', folder = '', autosave = true, rep = null, copy = false, pathbuilderId = null }) {
  await running
  nav.checkRelease()
  const from = lib.openId
  const id = uid()
  const write = () => nav.write({ id, name: name.trim(), now: new Date().toISOString() })
  let written = write()
  if (!written) return null
  let at
  const e = await during(async () => {
    try {
      let e = null
      // A copy is read back from what is stored, so edits made while it was being stored go in too.
      do {
        at = changes
        if (e) written = write()
        e = await storeFor(where).save({ ...written, ...(copy && { table: copyTable(written.table) }), meta: metaOf({ folder, autosave, pathbuilderId }) }, { expected: e?.revision ?? null })
      } while (copy && changes !== at && lib.openId === from)
      return e
    } catch (error) { console.error(error); nav.notify(`Not saved. ${storageText(error)}`, 'info'); return null }
  })
  if (!e) return null
  // What was on screen is the new character now: the one it came from is as stored again.
  const src = entryOf(from)
  if (src) src.file = null
  const c = entry({ ...told(e), where, rep })
  lib.chars.push(c)
  if (where === 'browser') askStorage()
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
  const from = lib.openId
  const d = lib.drafts[from]
  const c = await saveAsNew({ name, where, folder: d.folder, rep: d.rep && { ...d.rep, finished: true }, pathbuilderId: d.pathbuilderId })
  if (!c) return
  c.no = d.no // it is the same character, so it keeps its number
  lib.dlg = null
  if (lib.openId === from) { becomes(from, c.id); delete lib.drafts[from]; nav.open(c.id, { replace: true, keep: true }) }
  if (lib.dirty) save()
  nav.notify(where === 'cloud' ? `Saved “${characterName(c)}” to the cloud` : `Saved “${characterName(c)}” in this browser`)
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
  if (Array.isArray(id)) { for (const one of id) await saveAsCopy(one); return }
  const src = id ? lib.chars.find((c) => c.id === id) : current.value
  if (!src || lib.busy) return
  if (id) return duplicate(src)
  if (unfinished.value) { refuse(); return }
  if (isDraft(lib.openId)) { lib.dlg = { kind: 'firstSave' }; return }
  return keepCopy(src, src.where, (c) => `Saved as “${characterName(c)}”; you are now editing the copy`)
}
// #697: the way out of a failed cloud save. The copy lives in this browser; the cloud character keeps its last saved state.
export function saveCopyInBrowser() {
  const src = current.value; if (!src) return
  return keepCopy(src, 'browser', (c) => `Saved “${characterName(c)}” in this browser; you are now editing the copy`)
}
async function keepCopy(src, where, say) {
  const c = await saveAsNew({ name: `${src.name} (copy)`, where, folder: src.folder, autosave: src.autosave, rep: src.rep && { ...src.rep, finished: true }, copy: true })
  if (!c) return
  lib.dlg = null
  if (current.value === src) goOnWith(c.id)
  nav.notify(say(c))
}
/**
 * Put a copy just stored where its original is on screen. It is loaded as stored, so none of the original's table state comes with it;
 * the original's tab is loaded again when it is next shown.
 */
export function goOnWith(id, o) {
  forget(lib.openId)
  nav.open(id, o)
}
async function duplicate(src) {
  const name = `${src.name} (copy)`
  let c
  if (src.preset) c = addEntry({ ...src, name, edited: Date.now(), shareKey: null })
  else {
    await running
    try {
      const at = storeFor(src.where)
      const { document, table } = await at.load(src.id)
      const e = await at.save({ document: copyOf(document, { id: uid(), name, now: new Date().toISOString() }), table: copyTable(table), meta: { folder: src.folder, autosave: src.autosave } }, { expected: null })
      c = addEntry({ ...told(e), where: src.where })
    } catch (error) { nav.notify(`Not duplicated. ${storageText(error)}`, 'info'); return }
  }
  nav.notify(`Duplicated as “${characterName(c)}”`)
}

const moving = new Set() // ids on their way between the two places: a list taken meanwhile says nothing about them
/**
 * Move a character between this browser and the cloud, with its table state. Resolves to whether it moved; if not, the user
 * has been told and it is where it was.
 */
export async function move(id, where, o = {}) {
  const c = lib.chars.find((x) => x.id === id)
  if (!c || c.where === where || moving.has(id)) return false
  if (!nav.cloudGate(() => move(id, where), `Sign in to move “${characterName(c)}” to the cloud.`)) return false
  const arrived = () => {
    if (where === 'browser') askStorage()
    if (!o.quiet) nav.notify(where === 'cloud' ? `Moved “${characterName(c)}” to the cloud` : `Moved “${characterName(c)}” to this browser. Its viewer link no longer works.`)
    return true
  }
  // A toy character (an import) isn't stored yet, so only its row changes place.
  if (c.preset) { Object.assign(c, { where }); return arrived() }
  moving.add(id)
  try {
    // Saves wait, and then go to the new place.
    while (running) await running
    return await during(async () => {
      const from = c.where
      const { folder, autosave } = c
      try {
        const { entry: e, was } = await moveCharacter(id, { from, to: where, source: storeFor(from), target: storeFor(where), owner })
        Object.assign(c, { where, shareKey: e.meta.shareKey || null })
        // A tab that had it as it was stored goes on from the new copy, unsaved changes and all.
        if (open?.id === id && open.revision === was) open.revision = e.revision
        const tab = away.get(id)
        if (tab?.revision === was) Object.assign(tab, { revision: e.revision, saveFailed: '' })
        if (lib.openId === id) lib.saveFailed = ''
        // What changed while it was on its way.
        if (c.folder !== folder || c.autosave !== autosave) await storeFor(where).setMeta(id, { folder: c.folder, autosave: c.autosave })
        if (lib.held === id) keepPlay()
        return arrived()
      } catch (error) {
        console.error(error)
        const why = error.code === 'conflict' ? 'It changed somewhere else.' : error.code === 'gone' ? 'It was deleted somewhere else.' : storageText(error)
        nav.notify(error.unsure ? `Couldn't tell whether “${characterName(c)}” moved. It is settled when the cloud answers.` : `“${characterName(c)}” wasn't moved. ${why}`, 'info')
        return false
      }
    })
  } finally {
    moving.delete(id)
  }
}

/** `id`: one tab or row id, or several. */
export function setFolder(id, folder) {
  let name = (folder || '').trim()
  if (folder && !name) return // spaces alone make no folder: the dialogs keep Create disabled
  const found = [id].flat().map(entryOf).filter(Boolean)
  if (!found.length) return
  // A name that differs only in case joins the folder already there, under its spelling: one folder, one spelling (#843).
  const there = name && folders.value.find((f) => sameFolder(f, name))
  if (there) name = there
  // Read before the characters move: once they are in it, they are what lists it, and it goes when they leave (#841).
  const fresh = !!name && !there
  for (const c of found) setMeta(c, { folder: name })
  if (fresh) keepFolders([...lib.extraFolders, name])
  lib.dlg = null
}
function keepFolders(names) { lib.extraFolders = names; storeFolders(names) }
/** Keep these folders, those there aren't yet, with or without characters in them. */
export function addFolders(names) {
  const added = names.filter((n, i) => !folders.value.some((f) => sameFolder(f, n)) && names.findIndex((m) => sameFolder(m, n)) === i)
  keepFolders([...lib.extraFolders, ...added])
}

/* ---------- folders (one level, as in Pathbuilder) ---------- */
export const folderTaken = (name, except) => !!name && !(except && sameFolder(name, except)) && folders.value.some((f) => sameFolder(f, name))
export function createFolder(name) {
  name = name.trim(); if (!name || folderTaken(name)) return false
  keepFolders([...lib.extraFolders, name]); lib.dlg = null; return true
}
// Signed out, cloud characters can't be changed: they stay in the folder they are in.
const inFolder = (name) => lib.chars.filter((c) => sameFolder(c.folder, name))
const staying = (name) => (inFolder(name).some(locked) ? ` Cloud characters stay in “${name}” until you sign in.` : '')
export function renameFolder(old, name) {
  name = name.trim(); if (!name || folderTaken(name, old)) return false
  const left = staying(old)
  for (const c of inFolder(old)) if (!locked(c)) setMeta(c, { folder: name })
  for (const d of Object.values(lib.drafts)) if (sameFolder(d.folder, old)) d.folder = name
  keepFolders([...lib.extraFolders.filter((f) => !sameFolder(f, old)), name])
  if (sameFolder(lib.view.folder, old)) lib.view.folder = name
  lib.dlg = null
  if (left) nav.notify(`Renamed the folder to “${name}”.${left}`, 'info')
  return true
}
/** What the Delete folder confirmation says will happen, before anything does (#1056). */
export function deleteFolderText(name) {
  const xs = inFolder(name)
  if (!xs.length) return 'It is empty.'
  const stays = xs.some(locked)
  const n = xs.filter((c) => !locked(c)).length
  const moves = n ? `Its ${n} ${stays ? 'browser ' : ''}character${n === 1 ? '' : 's'} move${n === 1 ? 's' : ''} to No folder. ` : ''
  return `${moves}${stays ? 'Cloud characters, and so the folder, stay until you sign in. ' : ''}No character is deleted.`
}
// Deleting a folder never deletes characters: they move to No folder.
export function deleteFolder(name) {
  const left = staying(name)
  const xs = inFolder(name).filter((c) => !locked(c))
  const n = xs.length
  for (const c of xs) setMeta(c, { folder: '' })
  // A never-saved character that was to go in it would bring the folder back with its first save.
  for (const d of Object.values(lib.drafts)) if (sameFolder(d.folder, name)) d.folder = ''
  keepFolders(lib.extraFolders.filter((f) => !sameFolder(f, name)))
  if (sameFolder(lib.view.folder, name)) lib.view.folder = '*'
  lib.dlg = null
  const said = n ? `Deleted the folder “${name}”; its ${n} character${n === 1 ? '' : 's'} moved to No folder` : `Deleted the folder “${name}”`
  nav.notify(left ? `${n ? `Moved ${n} to No folder.` : ''}${left}`.trim() : said, left ? 'info' : undefined)
}

/** `id`: one tab or row id, or several. */
export async function del(id) {
  const ids = [id].flat().filter(entryOf)
  if (!ids.length) return
  const what = ids.length === 1 ? `“${displayName(ids[0])}”` : `${ids.length} characters`
  lib.dlg = null
  const stored = ids.filter((x) => !isDraft(x))
  if (stored.length && !await erase(stored)) return
  const drafts = ids.filter(isDraft)
  if (drafts.length) drop(drafts)
  nav.notify(`Deleted ${what}`)
}
/** Delete characters for good. False when any couldn't be; those are still there. */
export async function erase(ids) {
  await running
  const done = await Promise.allSettled(ids.map((id) => storeOf(id).remove(id)))
  drop(ids.filter((_, i) => done[i].status === 'fulfilled'))
  const failed = done.find((r) => r.status === 'rejected')
  if (failed) nav.notify(`Not deleted. ${storageText(failed.reason)}`, 'info')
  return !failed
}
/** #756: delete every cloud character, also one made elsewhere since the list was read. Resolves to how many, or null. */
export async function eraseCloud() {
  await running
  const had = rowIds()
  try { takeList('cloud', await storeFor('cloud').list(), had) } catch (error) { nav.notify(`Not deleted. ${storageText(error)}`, 'info'); return null }
  const ids = lib.chars.filter((c) => c.where === 'cloud' && !c.preset).map((c) => c.id)
  return await erase(ids) ? ids.length : null
}
/** #756: the account is gone, and its cloud rows with it, open or not. */
export function dropCloud() { drop(lib.chars.filter((c) => c.where === 'cloud' && !c.preset).map((c) => c.id)) }
/** Wait for the save that is going on, if any. */
export async function settle() { while (running) await running }
function drop(ids) {
  const wasOpen = ids.includes(lib.openId)
  lib.chars = lib.chars.filter((x) => !ids.includes(x.id))
  lib.picked = lib.picked.filter((x) => !ids.includes(x))
  for (const id of ids) closeNow(id)
  if (wasOpen) { Object.assign(lib, { dirty: false, saveFailed: '' }); open = null; nav.home({ deleted: true }) }
}

export function share(id) { nav.share(id) } // #699: exporting/exp.js

/** #754: give a cloud character a new viewer link; the old one stops working. Resolves to whether it has one now. */
export async function newLink(id) {
  const c = lib.chars.find((x) => x.id === id)
  if (!c || c.where !== 'cloud' || c.preset) return false
  try {
    await running
    const e = await storeFor('cloud').newLink(id)
    if (!e) throw new StorageError('cloud')
    c.shareKey = e.meta.shareKey
    return true
  } catch (error) { console.error(error); nav.notify(`Couldn't make a link. ${storageText(error)}`, 'info'); return false }
}

export const viewerUrl = (c) => `${location.origin}${viewPath(c.shareKey)}`

// #698: importing/imp.js registers what these do. The picker takes any character file or a backup.
export function pickFile(then) {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json'
  inp.onchange = () => { if (inp.files?.[0]) then(inp.files[0]) }
  inp.click()
}
export const importFromDisk = () => pickFile((f) => nav.importFile(f))
export const importChar = () => nav.importStart()
export const addEntry = (o) => { lib.chars.push(entry({ ...o, id: o.preset ? uid() : o.id || uid() })); return lib.chars.at(-1) }
export function freeName(n) { let k = 2; while (lib.chars.some((c) => c.name === `${n} (${k})`)) k++; return `${n} (${k})` }
