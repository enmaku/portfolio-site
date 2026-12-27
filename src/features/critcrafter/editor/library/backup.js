// #758: the backup file, every character and folder in one, and restoring from it. Restoring only adds, or replaces the one
// character the user says to. A backup holds native documents and folder names: nothing that is stored beside a character.
import { markRaw } from 'vue'
import { readDocument, summaryOf } from '../../engine/index.js'
import { BACKUP_FORMAT, BACKUP_VERSION, DAMAGED, unreadable } from './files.js'
import { lib, locked, folders, freeName, addFolders, sameFolder, hasCloud, storedList, storedAt, putStored, STORAGE_TEXT } from './library.js'

const places = () => (hasCloud() ? ['browser', 'cloud'] : ['browser'])
/** id → { where, entry }. Two stores hold one only while a move is unsettled: the one saved last counts. */
function byId(lists) {
  const found = new Map()
  for (const [where, entries] of lists) {
    for (const entry of entries) if (!(found.get(entry.id)?.entry.savedAt > entry.savedAt)) found.set(entry.id, { where, entry })
  }
  return found
}

/**
 * The backup of the last saved version of every character that can be read: { name, text, count }. Signed out, that is this
 * browser's. Throws a StorageError when one can't be read: a backup is never silently short.
 */
export async function backupFile(made = new Date()) {
  const all = byId(await Promise.all(places().map(async (where) => [where, await storedList(where)])))
  const characters = (await Promise.all([...all].map(async ([id, { where }]) => {
    const found = await storedAt(where, id)
    return found && { folder: found.entry.meta.folder || '', character: found.document }
  }))).filter(Boolean)
  return {
    name: `CritCrafter backup ${made.toLocaleDateString('en-CA')}.json`,
    text: JSON.stringify({ format: BACKUP_FORMAT, schemaVersion: BACKUP_VERSION, made: made.toISOString(), folders: folders.value, characters }, null, 2),
    count: characters.length,
  }
}

const sorted = (value) => (Array.isArray(value) ? value.map(sorted)
  : value && typeof value === 'object' ? Object.fromEntries(Object.keys(value).sort().map((k) => [k, sorted(value[k])]))
    : value)
// What makes two documents the same character: not when it was saved, on which rules, or the numbers worked out from it.
const content = (d) => JSON.stringify(sorted([d.meta?.name, d.details ?? {}, d.choices, d.import ?? null, d.extensions ?? null]))
const isText = (v) => typeof v === 'string'
const text = (v) => (isText(v) ? v.trim() : '')

// #947: a list that couldn't be read names none of its characters (planRestore). Each is asked for by id instead, so that one it
// holds is compared rather than called unreadable, and the row says which store it is in.
async function foundById(id, among) {
  for (const where of among) {
    const found = await storedAt(where, id).catch((error) => { console.error(error); return null })
    if (found) return { where, entry: found.entry }
  }
  return null
}

/** One character of the file against what is stored. `among`: the places to ask for one a list didn't name. */
async function rowOf(item, key, stored, seen, among) {
  const document = item?.character
  const name = text(document?.meta?.name) || `Character ${key + 1}`
  const bad = (why) => ({ key, name, state: 'bad', why })
  let summary
  try {
    readDocument(document)
    summary = summaryOf(document)
  } catch (error) {
    return bad(unreadable(error))
  }
  const { id } = document
  if (seen.has(id)) return bad('It is in the file twice.')
  seen.add(id)
  // Raw, so that a plan held in reactive state still hands out a document that can be cloned.
  const row = { key, name, summary, id, folder: text(item.folder), document: markRaw(document) }
  const theirs = Date.parse(document.meta.updatedAt)
  const here = stored.get(id) || await foundById(id, among)
  const kept = here ? null : lib.chars.find((c) => c.id === id && !c.preset)
  if (!here && !kept) return { ...row, state: 'new', on: true }
  let found = null
  if (here) found = await storedAt(here.where, id).catch((error) => { console.error(error); return null })
  if (found && content(found.document) === content(document)) return { ...row, state: 'same' }
  if (found) return { ...row, state: 'clash', pick: 'both', where: here.where, revision: found.entry.revision, mine: Date.parse(found.entry.savedAt), theirs }
  // In the cloud, and it can't be read now (signed out, no answer): it may well be the same one.
  return { ...row, state: 'clash', pick: 'mine', unread: true, locked: !!kept && locked(kept), theirs }
}

/**
 * What restoring a backup file would do: { made, total, folders, rows, where, signedIn }, or { problem }, what to tell the
 * user. A row's state is new (`on`), same, clash (`pick`: mine | theirs | both) or bad (`why`). `where`: where new ones go.
 */
export async function planRestore(json) {
  if (!Number.isInteger(json.schemaVersion) || json.schemaVersion < 1 || !Array.isArray(json.characters)) return { problem: DAMAGED }
  const among = places()
  const lists = await Promise.all(among.map(async (where) => {
    // Without the cloud's list, its characters are asked for by id (rowOf).
    try { return [where, await storedList(where)] } catch (error) { if (where === 'browser') throw error; console.error(error); return [where, []] }
  }))
  const stored = byId(lists)
  const seen = new Set()
  const rows = []
  for (const [key, item] of json.characters.entries()) rows.push(await rowOf(item, key, stored, seen, among))
  return {
    made: Date.parse(json.made) || null,
    total: rows.length,
    folders: (Array.isArray(json.folders) ? json.folders : []).map(text).filter(Boolean),
    rows, where: 'browser', signedIn: lib.signedIn,
  }
}

/** Whether restoring this row stores anything. */
export const restores = (r) => (r.state === 'new' && r.on) || (r.state === 'clash' && r.pick !== 'mine')
export const newFolders = (plan) => plan.folders.filter((name) => !folders.value.some((f) => sameFolder(f, name)))

const counted = (n, one, many) => `${n} ${n === 1 ? one : many}`
/** What a restore adds, in words: "2 characters", "1 folder", "2 characters and 1 folder". Empty when it adds nothing. */
export function additionsText(characters, folderCount) {
  return [characters && counted(characters, 'character', 'characters'), folderCount && counted(folderCount, 'folder', 'folders')].filter(Boolean).join(' and ')
}
/**
 * The dialog's line under its title: the file's characters, or, when it holds none (#945), the folders restoring it adds.
 * Never counts zero characters.
 */
export const fileText = (plan) => additionsText(plan.total, plan.total ? 0 : newFolders(plan).length) || 'Nothing to restore'

/**
 * The signed-out backup prompt: what a backup made now can hold, and what stays in the cloud, plus whether it offers a
 * backup at all. With nothing in this browser (#946) there is nothing to hold, so it says so and offers Sign in only.
 */
export function backUpPrompt(browser, cloud) {
  if (browser) return { title: 'Back up without your cloud characters?', body: `You're signed out, so the backup can only hold the ${browser} saved in this browser. ${cloud} in the cloud would be missing.`, canBackUp: true }
  const also = cloud ? ` Sign in to include the ${cloud} in the cloud.` : ''
  return { title: 'Nothing in this browser to back up', body: `You're signed out, and there is nothing saved in this browser to back up.${also}`, canBackUp: false }
}

/**
 * Carry out a plan. Rows that are stored leave it; one that couldn't be stays, with `why`.
 * Resolves to { done, replaced }: how many were stored, and the ids of those that replaced one.
 */
export async function restore(plan) {
  addFolders(plan.folders)
  const replaced = []
  let done = 0
  for (const r of [...plan.rows].filter(restores)) {
    const folder = folders.value.find((f) => sameFolder(f, r.folder)) || r.folder
    try {
      if (r.pick === 'theirs') {
        await putStored(r.where, r.document, { expected: r.revision })
        replaced.push(r.id)
      } else {
        const document = r.pick === 'both' ? { ...r.document, id: crypto.randomUUID(), meta: { ...r.document.meta, name: freeName(r.name) } } : r.document
        await putStored(plan.where, document, { folder, expected: null })
      }
      plan.rows.splice(plan.rows.findIndex((x) => x.key === r.key), 1)
      done++
    } catch (error) {
      console.error(error)
      plan.rows.find((x) => x.key === r.key).why = error.code === 'conflict' ? 'It changed somewhere else. Open the backup again.' : STORAGE_TEXT[error.code] || STORAGE_TEXT.unavailable
    }
  }
  return { done, replaced }
}
