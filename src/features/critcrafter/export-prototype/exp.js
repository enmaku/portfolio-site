// PROTOTYPE, THROWAWAY (#699, map #639): getting a character out. The CritCrafter file, the Pathbuilder JSON, the viewer link, and a backup.
// Decided: take A. ?exp=B|C still shows the rejected takes. They disagree on where export lives and when you learn what Pathbuilder's format can't hold.
// A: one Export dialog with a format choice; a separate Viewer link dialog; Back up all is a button under the folders.
// B: submenus that act at once, the losses in a toast afterwards; a backup is made by ticking rows in the table.
// C: one side panel per character with the link and both files; the same panel, with a checklist, makes a backup.
// The files are stubs with the list's fields. Nothing reads the real format, and no key is stored anywhere.
import { reactive, computed } from 'vue'
import { Notify, copyToClipboard } from 'quasar'
import { state } from '../editor-prototype/store.js'
import { isDormant } from '../variants-prototype/variants.js'
import { nativeItem } from '../dormancy-prototype/runeFiles.js'
import { lib, nav, locked, move, viewerUrl, save } from '../library-prototype/library.js'

export const TAKES = { A: 'Export dialog', B: 'Straight from the menu', C: 'Side panel' }
export const exp = reactive({
  take: 'A',
  dlg: null, // A: { id } the export dialog
  fmt: 'native', // A: the chosen format
  link: null, // A and B: the character id whose viewer link dialog is open
  renew: null, // the character id whose link is about to be replaced
  lost: null, // B: the character id whose left-out list is open (from the toast)
  panel: null, // C: { id } one character, or { backup: true }
  picked: [], // B: ticked rows; C: the backup checklist
})
export const charOf = (id) => (id === 'new' ? lib.draft : lib.chars.find((c) => c.id === id)) || null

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
  if (state.overrides.some((o) => o.stat === 'Initiative')) rows.push(out('Initiative', 'Custom modifier'))
  return rows
}

/* ---------- files ---------- */
const slim = (s) => s.replace(/[^\p{L}\p{N}_\- ]+/gu, '').trim() || 'character'
const STUB = 'PROTOTYPE stub, not the real format'
const nativeDoc = (c) => ({ format: 'critcrafter-character', schemaVersion: 1, id: c.id, prototype: STUB, details: { name: c.name }, choices: { class: c.cls, level: c.level, ancestry: c.ancestry, heritage: c.heritage, ...(c.id === lib.openId ? { inventory: { items: state.gear.map(nativeItem) } } : {}) } })
const pbDoc = (c) => ({ success: true, prototype: STUB, build: { name: c.name, class: c.cls, level: c.level, ancestry: c.ancestry, heritage: c.heritage } })
export const fileName = (c, fmt) => slim(c.name) + (fmt === 'pb' ? '.pathbuilder.json' : '.critcrafter.json')
function download(name, doc) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' }))
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
export function exportFile(id, fmt) {
  const c = charOf(id); if (!c) return
  download(fileName(c, fmt), fmt === 'pb' ? pbDoc(c) : nativeDoc(c))
  const n = fmt === 'pb' ? losses(c).length : 0
  if (exp.take !== 'B' || !n) { nav.notify(`Exported “${c.name}”`); return }
  Notify.create({ message: `Exported “${c.name}” for Pathbuilder`, caption: `${n} thing${n === 1 ? '' : 's'} left out or simplified`, icon: 'check', color: 'grey-9', position: 'top', timeout: 8000, actions: [{ label: 'Show', color: 'white', noCaps: true, handler: () => { exp.lost = id } }, { icon: 'close', color: 'white', round: true, 'aria-label': 'Close' }] })
}

/* ---------- backup ---------- */
// Signed out, cloud characters can't be read, so they can't be backed up.
export const canBackUp = computed(() => lib.chars.filter((c) => !locked(c)))
export const lockedCount = computed(() => lib.chars.filter(locked).length)
export const backupName = () => `CritCrafter backup ${new Date().toLocaleDateString('en-CA')}.json`
export function backUp(ids) {
  const cs = canBackUp.value.filter((c) => ids.includes(c.id)); if (!cs.length) return
  download(backupName(), { format: 'critcrafter-backup', schemaVersion: 1, prototype: STUB, made: new Date().toISOString(), folders: [...new Set(cs.map((c) => c.folder).filter(Boolean))], characters: cs.map((c) => ({ folder: c.folder, character: nativeDoc(c) })) })
  nav.notify(`Backed up ${cs.length} character${cs.length === 1 ? '' : 's'}`)
}
export const allPicked = computed(() => !!canBackUp.value.length && canBackUp.value.every((c) => exp.picked.includes(c.id)))
export const pickAll = (on) => { exp.picked = on ? canBackUp.value.map((c) => c.id) : [] }

/* ---------- opening ---------- */
export function openExport(id) { if (exp.take === 'C') exp.panel = { id }; else { exp.fmt = 'native'; exp.dlg = { id } } }
export function openLink(id) { if (exp.take === 'C') exp.panel = { id }; else exp.link = id }
export function openBackup() { pickAll(true); exp.panel = { backup: true } }

/* ---------- viewer link ---------- */
export function copyLink(c) { copyToClipboard(viewerUrl(c)).then(() => nav.notify('Viewer link copied'), () => nav.notify("The browser didn't allow copying. Select the link and copy it.", 'info')) }
// #709: your own link, in a new browser tab.
export const visit = (c) => { const q = new URLSearchParams(location.search); q.delete('open'); q.set('view', 'own'); q.set('of', c.name); window.open(`${location.pathname}?${q}`, '_blank') }
export function renewLink(id) {
  const go = () => { const c = charOf(id); c.shareKey = Math.random().toString(16).slice(2, 10); exp.renew = null; copyToClipboard(viewerUrl(c)).catch(() => {}); nav.notify('New link copied. The old one no longer works.') }
  if (nav.cloudGate(go, 'Sign in to replace the viewer link.')) go()
}
// A browser character has no link until it moves. The surface that asked shows it afterwards.
export function moveForLink(id) {
  const back = { link: exp.link, panel: exp.panel }
  const go = () => { move(id, 'cloud'); exp.link = back.link; exp.panel = back.panel }
  exp.link = null; exp.panel = null
  if (nav.cloudGate(go, 'Sign in to share a viewer link.')) go()
}
export function saveForLink() { exp.link = null; exp.panel = null; save() }
nav.share = openLink
