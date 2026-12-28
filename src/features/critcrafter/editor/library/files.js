// #757: CritCrafter files. What an export holds, and what a file the user opens turns out to be.
import { DocumentError, openSession, readDocument } from '../../engine/index.js'
import { peek } from './library.js'

const slim = (name) => name.replace(/[^\p{L}\p{N}_\- ]+/gu, '').replace(/ {2,}/g, ' ').trim() || 'character'
export const fileNameFor = (name, extension) => `${slim(name)}.${extension}.json`

/** The last saved version of a character as a file, { name, text }, or null when none is stored. Table state is never in a document. */
export async function savedFile(id) {
  const found = await peek(id)
  return found && { name: fileNameFor(found.document.meta.name, 'critcrafter'), text: JSON.stringify(found.document, null, 2) }
}

/**
 * The last saved version as a Pathbuilder export, { name, text, losses }, or null when none is stored. `losses` is what that
 * format leaves out or simplifies (engine/pathbuilder/write.js).
 */
export async function savedPathbuilder(id, bundle) {
  const found = await peek(id)
  if (!found) return null
  const { file, losses } = openSession({ bundle, document: found.document }).pathbuilder()
  return { name: fileNameFor(found.document.meta.name, 'pathbuilder'), text: JSON.stringify(file, null, 2), losses }
}

export const BACKUP_FORMAT = 'critcrafter-backup'
export const BACKUP_VERSION = 1

const NOT_OURS = "That file isn't a CritCrafter or Pathbuilder character."
export const DAMAGED = "That file is damaged, so it can't be opened."
const NEWER = 'This file is from a newer version of CritCrafter. Reload the page, then try again.'
const SAYS = { 'not-a-character': NOT_OURS, damaged: DAMAGED, 'newer-version': NEWER }
export const SHARE_COPY = "A Share Copy can't be imported. In Pathbuilder, use Export JSON and import the id it gives, or the file."
const WHY = { 'not-a-character': "It isn't a CritCrafter character.", damaged: 'It is damaged.', 'newer-version': 'It is from a newer version of CritCrafter. Reload the page, then try again.' }
/** Why one character of a backup can't be read, in words for the user. */
export function unreadable(error) {
  if (!(error instanceof DocumentError)) console.error(error)
  return WHY[error.reason] || WHY.damaged
}

/**
 * What the text of a file is: { document } a CritCrafter character that can be opened, { json } a backup or a Pathbuilder export
 * (read elsewhere), or { problem }, what to tell the user.
 */
export function openedFile(text) {
  let json
  // Text that starts like JSON and doesn't parse was cut off or altered.
  try { json = JSON.parse(text) } catch { return { problem: text.trimStart().startsWith('{') ? DAMAGED : NOT_OURS } }
  if (json?.format === BACKUP_FORMAT) return json.schemaVersion > BACKUP_VERSION ? { problem: NEWER } : { json }
  if (json?.build) return { json }
  // A Share Copy holds the clicks, not the character.
  if (json?.characterData) return { problem: SHARE_COPY }
  try { readDocument(json) } catch (error) {
    if (!(error instanceof DocumentError)) console.error(error)
    return { problem: SAYS[error.reason] || DAMAGED }
  }
  return { document: json }
}
