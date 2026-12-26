// #757: CritCrafter files. What an export holds, and what a file the user opens turns out to be.
import { DocumentError, readDocument } from '../../engine/index.js'
import { peek } from './library.js'

const slim = (name) => name.replace(/[^\p{L}\p{N}_\- ]+/gu, '').replace(/ {2,}/g, ' ').trim() || 'character'
export const fileNameFor = (name, extension) => `${slim(name)}.${extension}.json`

/** The last saved version of a character as a file, { name, text }, or null when none is stored. Table state is never in a document. */
export async function savedFile(id) {
  const found = await peek(id)
  return found && { name: fileNameFor(found.document.meta.name, 'critcrafter'), text: JSON.stringify(found.document, null, 2) }
}

const NOT_OURS = "That file isn't a CritCrafter or Pathbuilder character."
const DAMAGED = "That file is damaged, so it can't be opened."
const NEWER = 'This file is from a newer version of CritCrafter. Reload the page, then try again.'
const SAYS = { 'not-a-character': NOT_OURS, damaged: DAMAGED, 'newer-version': NEWER }

/**
 * What the text of a file is: { document } a CritCrafter character that can be opened, { json } a backup or a Pathbuilder export
 * (read elsewhere), or { problem }, what to tell the user.
 */
export function openedFile(text) {
  let json
  // Text that starts like JSON and doesn't parse was cut off or altered.
  try { json = JSON.parse(text) } catch { return { problem: text.trimStart().startsWith('{') ? DAMAGED : NOT_OURS } }
  if (json?.format === 'critcrafter-backup') return json.schemaVersion > 1 ? { problem: NEWER } : { json }
  if (json?.build) return { json }
  try { readDocument(json) } catch (error) {
    if (!(error instanceof DocumentError)) console.error(error)
    return { problem: SAYS[error.reason] || DAMAGED }
  }
  return { document: json }
}
