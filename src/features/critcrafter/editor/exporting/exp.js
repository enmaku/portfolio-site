// #699: getting a character out: the CritCrafter file, the Pathbuilder JSON, the viewer link, and a backup.
// One Export dialog with a format choice; a separate Viewer link dialog; Back up all is a button under the folders.
// The Pathbuilder file and what it loses are worked out from the last saved version (library/files.js). The backup is library/backup.js.
import { reactive, computed } from 'vue'
import { copyToClipboard } from 'quasar'
import { lib, nav, locked, move, viewerUrl, save, newLink, entryOf, characterName, STORAGE_TEXT } from '../library/library.js'
import { savedFile, savedPathbuilder, fileNameFor } from '../library/files.js'
import { backupFile } from '../library/backup.js'
import { rules } from '../rules/rules.js'

export const exp = reactive({
  dlg: null, // { id } the export dialog
  fmt: 'native', // the chosen format
  pb: null, // the dialog's Pathbuilder file: { losses }, { unsaved } or { failed }; null while it is worked out
  link: null, // the character id whose viewer link dialog is open
  renew: null, // the character id whose link is about to be replaced
})
export const charOf = (id) => entryOf(id)

/* ---------- files ---------- */
export const fileName = (c, fmt) => fileNameFor(c.name, fmt === 'pb' ? 'pathbuilder' : 'critcrafter')
function download(name, text) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
const whyNot = (error) => STORAGE_TEXT[error.code] || (console.error(error), STORAGE_TEXT.unavailable)
// Both files are of the last saved version, read from the store.
export async function exportFile(id, fmt) {
  const c = charOf(id); if (!c) return
  let file
  try { file = fmt === 'pb' ? await savedPathbuilder(id, rules.bundle.value) : await savedFile(id) } catch (error) { nav.notify(`Not exported. ${whyNot(error)}`, 'info'); return }
  if (!file) { nav.notify(`Save “${characterName(c)}” first, then export it.`, 'info'); return }
  download(file.name, file.text)
  nav.notify(`Exported “${characterName(c)}”`)
}

/* ---------- backup ---------- */
// Signed out, cloud characters can't be read, so they can't be backed up.
export const canBackUp = computed(() => lib.chars.filter((c) => !locked(c)))
export const lockedCount = computed(() => lib.chars.filter(locked).length)
export async function backUp() {
  let file
  try { file = await backupFile() } catch (error) { console.error(error); nav.notify(`Not backed up. ${STORAGE_TEXT[error.code] || STORAGE_TEXT.unavailable}`, 'info'); return }
  download(file.name, file.text)
  const unsaved = lib.dirty || lib.unsaved.length ? " Unsaved changes aren't in it." : ''
  nav.notify(`Backed up ${file.count} character${file.count === 1 ? '' : 's'}.${unsaved}`)
}

/* ---------- opening ---------- */
export async function openExport(id) {
  exp.fmt = 'native'; exp.pb = null
  const dlg = exp.dlg = { id }
  let found
  try {
    const file = await savedPathbuilder(id, rules.bundle.value)
    found = file ? { losses: file.losses } : { unsaved: true }
  } catch (error) { found = { failed: whyNot(error) } }
  // Closed, or opened for another character, meanwhile.
  if (exp.dlg && exp.dlg.id === dlg.id) exp.pb = found
}
export function openLink(id) { exp.link = id }

/* ---------- viewer link ---------- */
export function copyLink(c) { copyToClipboard(viewerUrl(c)).then(() => nav.notify('Viewer link copied'), () => nav.notify("The browser didn't allow copying. Select the link and copy it.", 'info')) }
// #709: your own link, in a new browser tab.
export const visit = (c) => { window.open(viewerUrl(c), '_blank') }
export function renewLink(id) {
  const go = async () => {
    exp.renew = null
    if (!await newLink(id)) return
    // Not every browser still allows copying after the wait for the cloud.
    const copied = await copyToClipboard(viewerUrl(charOf(id))).then(() => true, () => false)
    nav.notify(copied ? 'New link copied. The old one no longer works.' : 'New link made. The old one no longer works.')
  }
  if (nav.cloudGate(go, 'Sign in to replace the viewer link.')) go()
}
// A browser character has no link until it moves; the dialog shows it afterwards.
export function moveForLink(id) {
  const go = async () => { if (await move(id, 'cloud')) exp.link = id }
  exp.link = null
  if (nav.cloudGate(go, 'Sign in to share a viewer link.')) go()
}
export function saveForLink() { exp.link = null; save() }
nav.share = openLink
