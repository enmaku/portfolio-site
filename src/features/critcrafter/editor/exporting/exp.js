// #699: getting a character out: the CritCrafter file, the Pathbuilder JSON, the viewer link, and a backup.
// One Export dialog with a format choice; a separate Viewer link dialog; Back up all is a button under the folders.
// The files are stubs with the list's fields (marked `stub`). Nothing reads the real format, and no key is stored anywhere.
import { reactive, computed } from 'vue'
import { copyToClipboard } from 'quasar'
import { state } from '../store/index.js'
import { isDormant } from '../plan/variants.js'
import { nativeItem } from '../runes/runeFiles.js'
import { lib, nav, locked, move, viewerUrl, save, newLink, entryOf, STORAGE_TEXT } from '../library/library.js'
import { savedFile, fileNameFor } from '../library/files.js'

export const exp = reactive({
  dlg: null, // { id } the export dialog
  fmt: 'native', // the chosen format
  link: null, // the character id whose viewer link dialog is open
  renew: null, // the character id whose link is about to be replaced
})
export const charOf = (id) => entryOf(id)

/* ---------- what Pathbuilder's format can't hold ---------- */
// `out`: not in the file at all. `alt`: in the file, but simpler than in CritCrafter.
const out = (name, note) => ({ kind: 'out', name, note })
const alt = (name, note) => ({ kind: 'alt', name, note })
const CANNED = {
  'Ysolde Vane': [out('Wasp swarm', 'Swarm companion'), alt("Whiskers' Skilled ability", 'Without its skill, Stealth')],
  'Brakka Ironsong': [],
  'Pip Thistledown': [alt('Belt pouch in Backpack', 'As two separate containers')],
  'Ash-in-Winter': [out('Initiative +1', 'Custom modifier')],
  'Marisol of the Tides': [out('No bulk tracking', 'House rule'), out('Horde of crabs', 'Horde companion'), out('“Old Faithful”', 'Nickname of a rope'), alt('Sea pouch in Backpack', 'As two separate containers'), alt("Pebble's Skilled ability", 'Without its skill, Nature'), alt('Spells on a coral wand', 'Under Other Spells, not on the wand')],
}
export function losses(c) {
  if (!c) return []
  const rows = [...(CANNED[c.name] || [])]
  if (c.id !== lib.openId) return rows
  // The open character: whatever is really set in the editor right now.
  if (state.variants.noBulk) rows.push(out('No bulk tracking', 'House rule'))
  if (state.variants.weightlessCoins) rows.push(out('Weightless coins', 'House rule'))
  for (const s of state.slots) if (isDormant(s) && s.value) rows.push(out(String(s.value), 'Dormant pick'))
  if (state.overrides.some((o) => o.stat === 'initiative')) rows.push(out('Initiative', 'Custom modifier'))
  return rows
}

/* ---------- files ---------- */
const STUB = 'Not the real format yet'
const nativeDoc = (c) => ({ format: 'critcrafter-character', schemaVersion: 1, id: c.id, stub: STUB, details: { name: c.name }, choices: { class: c.cls, level: c.level, ancestry: c.ancestry, heritage: c.heritage, ...(c.id === lib.openId ? { inventory: { items: state.gear.map(nativeItem) } } : {}) } })
const pbDoc = (c) => ({ success: true, stub: STUB, build: { name: c.name, class: c.cls, level: c.level, ancestry: c.ancestry, heritage: c.heritage } })
export const fileName = (c, fmt) => fileNameFor(c.name, fmt === 'pb' ? 'pathbuilder' : 'critcrafter')
function download(name, text) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
// The CritCrafter file is the last saved version, read from the store.
export async function exportFile(id, fmt) {
  const c = charOf(id); if (!c) return
  let file
  try { file = fmt === 'pb' ? { name: fileName(c, fmt), text: JSON.stringify(pbDoc(c), null, 2) } : await savedFile(id) } catch (error) { nav.notify(`Not exported. ${STORAGE_TEXT[error.code] || STORAGE_TEXT.unavailable}`, 'info'); return }
  if (!file) { nav.notify(`Save “${c.name}” first, then export it.`, 'info'); return }
  download(file.name, file.text)
  nav.notify(`Exported “${c.name}”`)
}

/* ---------- backup ---------- */
// Signed out, cloud characters can't be read, so they can't be backed up.
export const canBackUp = computed(() => lib.chars.filter((c) => !locked(c)))
export const lockedCount = computed(() => lib.chars.filter(locked).length)
export const backupName = () => `CritCrafter backup ${new Date().toLocaleDateString('en-CA')}.json`
export function backUp(ids) {
  const cs = canBackUp.value.filter((c) => ids.includes(c.id)); if (!cs.length) return
  download(backupName(), JSON.stringify({ format: 'critcrafter-backup', schemaVersion: 1, stub: STUB, made: new Date().toISOString(), folders: [...new Set(cs.map((c) => c.folder).filter(Boolean))], characters: cs.map((c) => ({ folder: c.folder, character: nativeDoc(c) })) }, null, 2))
  nav.notify(`Backed up ${cs.length} character${cs.length === 1 ? '' : 's'}`)
}

/* ---------- opening ---------- */
export function openExport(id) { exp.fmt = 'native'; exp.dlg = { id } }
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
