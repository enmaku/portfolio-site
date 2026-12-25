// PROTOTYPE, THROWAWAY (#698, map #639): starting an import, what the import tells you, re-importing, and restoring a backup.
// Three takes on the editor route, ?imp=A|B|C. They disagree on where you start and where the import report lives.
// A: a dialog, and the report in a dialog over the new character. B: a popover on the button, and the report as a section of the planner.
// C: a panel across the library, and the report as a page comparing Pathbuilder with CritCrafter.
// Nothing is fetched or parsed: ids and files resolve to canned results, and every import is the toy wizard.
import { reactive, computed } from 'vue'
import { state, engine, slotText, commit, setPick } from '../editor-prototype/store.js'
import { statusOf } from '../levelup-prototype/build.js'
import { lib, nav, current, guard, draftFrom, addEntry, freeName, move } from '../library-prototype/library.js'
import { parsePathbuilderId } from '../viewer/pathbuilderId.js'

export const TAKES = { A: 'Dialogs', B: 'In the planner', C: 'Compare page' }
export const USES = { 1: 'Switch', 2: 'Sum', 3: 'Detail dialog' }
export const imp = reactive({
  take: 'B',
  use: '1', // how a differing number is matched to Pathbuilder: 1 switch, 2 sum, 3 in the stat's detail dialog
  start: false, // the take's own start surface
  text: '', busy: false, err: '',
  confirm: null, // { src, dup, pets } something to ask before the character opens
  restore: null, // the backup being restored
  report: false, // A: the dialog; C: the page
  nonce: 0, // reruns the toy preset when the open character is replaced
  drag: false,
})

/* ---------- canned sources ---------- */
const PB = {
  204815: { id: '204815', name: 'Sorrel Quickwater', pets: ['Ashfang', 'Whiskers'] },
  118822: { id: '118822', name: 'Ysolde Vane' },
}
export const RECENT = [{ id: '204815', name: 'Sorrel Quickwater' }, { id: '118822', name: 'Ysolde Vane' }] // the viewer's Recent list
export const FILES = {
  pb: { label: 'Pathbuilder file', kind: 'pathbuilder', name: 'Sorrel Quickwater' },
  native: { label: 'CritCrafter file', kind: 'native', name: 'Tamsin Reed' },
  dup: { label: 'CritCrafter file you already have', kind: 'native', name: 'Marisol of the Tides' },
  backup: { label: 'Backup', kind: 'backup' },
  newer: { label: 'File from a newer version', kind: 'newer' },
  bad: { label: 'Unreadable file', kind: 'bad' },
}
const byName = (n) => lib.chars.find((c) => c.name === n)

/* ---------- starting ---------- */
export function openStart(text = '') { imp.text = text; imp.err = ''; imp.busy = false; imp.start = true }
export function closeStart() { imp.start = false; imp.err = '' }
export function submitId(text = imp.text) {
  imp.text = text; imp.err = ''
  const id = parsePathbuilderId(text)
  if (!id) { imp.err = "That isn't a Pathbuilder id or link."; return }
  imp.busy = true
  setTimeout(() => {
    imp.busy = false
    if (nav.cloudDown()) { imp.err = "Couldn't reach Pathbuilder. Try again, or import its JSON file."; return }
    const src = PB[id]
    if (!src) { imp.err = `Pathbuilder has no character with id ${id}. In Pathbuilder, use Export JSON to get one.`; return }
    ask({ from: 'pathbuilder', ...src })
  }, 700)
}
// Something to ask? Only when you already have this character, or the mobile viewer holds pet choices for it.
function ask(src) {
  const dup = byName(src.name)
  if (dup || src.pets) { imp.start = false; imp.confirm = { src, dup: dup?.id || null, pets: !!src.pets } } else finish(src)
}
export function gotFile(k) {
  const f = FILES[k]; imp.start = false
  if (f.kind === 'backup') { startRestore(); return }
  if (f.kind === 'newer') { nav.notify('This file is from a newer version of CritCrafter. Reload the page, then try again.', 'info'); return }
  if (f.kind === 'bad') { nav.notify("That file isn't a CritCrafter or Pathbuilder character.", 'info'); return }
  ask({ from: f.kind, name: f.name })
}
// A real file from the picker or dropped on the page: only its kind and name are read.
export function readFile(file) {
  file.text().then((t) => {
    let j = null; try { j = JSON.parse(t) } catch { /* not JSON */ }
    if (j?.format === 'critcrafter-backup') { startRestore(); return }
    if (j?.build) { imp.start = false; ask({ from: 'pathbuilder', name: j.build.name || 'Unnamed character' }); return }
    if (j?.format === 'critcrafter-character') { imp.start = false; ask({ from: 'native', name: j.details?.name || 'Unnamed character' }); return }
    gotFile('bad')
  })
}
const newRep = (src, pets) => (src.from === 'pathbuilder' ? { ok: {}, was: null, pets: pets ? src.pets : null, date: Date.now() } : null)
export function finish(src, { replace = null, pets = false } = {}) {
  imp.confirm = null; imp.start = false; imp.text = ''
  guard(() => {
    const rep = newRep(src, pets)
    if (replace) { const c = lib.chars.find((x) => x.id === replace); c.rep = rep; c.preset = 'import'; lib.dirty = true; imp.nonce++; nav.open(replace) }
    else { lib.draft = draftFrom({ name: byName(src.name) ? freeName(src.name) : src.name, preset: 'import', rep }); lib.dirty = true; imp.nonce++; nav.open('new') }
    imp.report = !!rep && imp.take !== 'B'
    if (!rep) nav.notify(`Opened “${src.name}”`)
  })
}

/* ---------- the report ---------- */
export const rep = computed(() => current.value?.rep || null)
// Run by the page after the toy preset loads, for a character that came from Pathbuilder.
export function applyReport() {
  if (!rep.value) { return }
  const sl = (id) => state.slots.find((s) => s.id === id)
  state.overrides = []; state.diffs = []
  const e = engine.value.byKey
  const was = { ac: e.ac.value + 1, fort: e.fort.value - 1 }
  for (const id of ['si3', 'si5']) { const s = sl(id); if (s) s.guessed = true }
  const b = sl('b1'); b.value = { ...b.value, bg: [], bgFree: [] }; b.imported = false
  rep.value.was = was
  rep.value.first = { si3: slotText(sl('si3')), si5: slotText(sl('si5')) }
}
// Demo only: fills in the choice the import left empty.
export function enterBoosts() { const b = state.slots.find((s) => s.id === 'b1'); if (b) setPick(b, { ...b.value, bg: ['Int'], bgFree: ['Dex'] }) }
export const GROUPS = {
  enter: { label: 'Enter again', icon: 'edit_note', color: 'warning', css: 'var(--q-warning)', note: "Pathbuilder's version breaks the rules, so these were left empty." },
  differ: { label: 'Numbers that differ', icon: 'compare', color: 'warning', css: 'var(--q-warning)', note: 'CritCrafter follows the rules.' },
  guess: { label: 'Guessed', icon: 'help', color: 'info', css: 'var(--q-info)', note: "Pathbuilder doesn't say when these were picked. Your current numbers are right either way." },
  kept: { label: 'Unsupported', icon: 'extension', color: 'info', css: 'var(--q-info)', note: "Kept as they came. They can't be edited, and their numbers aren't checked." },
}
const sg = (n) => (n >= 0 ? '+' : '') + n
export const items = computed(() => {
  const r = rep.value; if (!r?.was || !state.slots.length) return []
  const sl = (id) => state.slots.find((s) => s.id === id)
  const e = engine.value.byKey; const out = []
  const push = (o) => out.push({ ...o, done: !!o.fixed || !!r.ok[o.id] })
  // While a choice is still missing, a difference may only be that gap: a custom modifier made now would be wrong once it is entered.
  const missing = !!sl('b1') && statusOf(sl('b1')) === 'todo'
  if (sl('b1')) push({ id: 'b1', group: 'enter', title: 'Background ability boosts', pb: 'Intelligence twice', cc: statusOf(sl('b1')) === 'todo' ? 'Empty' : 'Entered', slot: 'b1', fixed: statusOf(sl('b1')) !== 'todo' })
  // The comparison leaves conditions out. `base` is CritCrafter's number without the modifier that matches Pathbuilder.
  const d = (k, label, flat, why) => {
    const v = e[k].value - (e[k].condDelta || 0); const o = pbMod(label); const add = o ? o.delta - o.before : 0; const f = (n) => (flat ? n : sg(n))
    push({ id: k, group: 'differ', title: label, why, stat: k, label, wait: missing && !o, on: !!o, base: f(v - add), delta: o ? add : r.was[k] - v, pb: f(r.was[k]), cc: f(v), fixed: imp.take !== 'B' && v === r.was[k] })
  }
  d('ac', 'Armor Class', true, 'Pathbuilder adds a bonus with no source')
  d('fort', 'Fortitude', false, 'Pathbuilder misses the level 5 increase')
  for (const [id, L] of [['si3', 3], ['si5', 5]]) if (sl(id)) push({ id, group: 'guess', title: `Skill increase, level ${L}`, pb: 'Not recorded', cc: slotText(sl(id)) || 'Empty', slot: id, fixed: slotText(sl(id)) !== r.first[id] })
  push({ id: 'sf4', group: 'kept', title: 'Impulse Junkie', pb: 'Skill feat, level 4', cc: 'Kept', slot: 'sf4' })
  push({ id: 'elem', group: 'kept', title: 'Elementalist', pb: 'Spellcaster', cc: 'Kept', tab: 'Spells' })
  push({ id: 'capt', group: 'kept', title: 'Captain Dedication', pb: 'Follower', cc: 'Kept', tab: 'Pets' })
  return out
})
export const left = computed(() => items.value.filter((i) => !i.done).length)
export const tickable = computed(() => items.value.some((i) => !i.done && !i.wait && i.group !== 'enter'))
export const inGroup = (g) => items.value.filter((i) => i.group === g)
export const ok = (i) => { rep.value.ok[i.id] = !rep.value.ok[i.id] }
export const okAll = () => { for (const i of items.value) if (i.group !== 'enter' && !i.wait) rep.value.ok[i.id] = true }
// Matching Pathbuilder is a custom modifier labelled as such, on top of any the user already had; taking it off restores theirs.
const pbMod = (label) => state.overrides.find((o) => o.stat === label && o.from === 'pb')
export const sgn = sg
export function matchPb(i, on) {
  if (on === i.on || (on && i.wait)) return
  const had = pbMod(i.label)?.before ?? state.overrides.find((o) => o.stat === i.label)?.delta ?? 0
  commit(on ? `${i.label} matched to Pathbuilder` : `${i.label} back to CritCrafter's number`)
  state.overrides = state.overrides.filter((o) => o.stat !== i.label)
  if (on) state.overrides.push({ stat: i.label, delta: had + i.delta, from: 'pb', before: had })
  else if (had) state.overrides.push({ stat: i.label, delta: had })
}
export const usePb = (i) => matchPb(i, true)
export function goTo(i) {
  if (imp.take === 'C' && i.slot) { state.picking = i.slot; return }
  imp.report = false
  setTimeout(() => {
    if (i.stat) { state.inspect = i.stat; return }
    if (i.tab) { state.refTabReq = i.tab; return }
    const el = document.querySelector(`[data-plan-row="${i.slot}"]`); if (!el) return
    el.scrollIntoView({ block: 'center', behavior: 'smooth' })
    el.style.setProperty('--ep-flash-c', GROUPS[i.group].css)
    el.classList.remove('ep-attn-flash'); void el.offsetWidth; el.classList.add('ep-attn-flash')
    setTimeout(() => el.classList.remove('ep-attn-flash'), 1900)
  }, 350)
}

/* ---------- restoring a backup ---------- */
function startRestore() {
  imp.start = false
  const mine = (n) => byName(n)?.edited
  const day = 864e5
  imp.restore = {
    made: Date.now() - 12 * day, where: 'browser',
    rows: [
      { name: 'Tamsin Reed', sub: 'Ranger 6 · Elf', state: 'new', on: true },
      { name: 'Gorrim', sub: 'Barbarian 3 · Orc', state: 'new', on: true },
      { name: 'Lio Marsh', sub: 'Oracle 10 · Human', state: 'new', on: true },
      ...['Brakka Ironsong', 'Ash-in-Winter'].filter(mine).map((name) => ({ name, state: 'same' })),
      ...['Pip Thistledown', 'Marisol of the Tides'].filter(mine).map((name, i) => ({ name, state: 'clash', mine: mine(name), theirs: Date.now() - (i ? 13 : 30) * day, pick: 'both' })),
    ],
  }
}
export const restoreCount = computed(() => imp.restore?.rows.filter((r) => (r.state === 'new' && r.on) || (r.state === 'clash' && r.pick !== 'mine')).length || 0)
export function doRestore() {
  const go = () => {
    const { rows, where } = imp.restore; const n = restoreCount.value; const made = []
    for (const r of rows) {
      if (r.state === 'new' && r.on) { const [cl, anc] = r.sub.split(' · '); const m = cl.match(/(.*) (\d+)$/); made.push(addEntry({ name: r.name, cls: m[1], level: +m[2], ancestry: anc, heritage: anc, preset: 'import' })) }
      if (r.state === 'clash') { const c = byName(r.name); if (r.pick === 'theirs') c.edited = r.theirs; if (r.pick === 'both') made.push(addEntry({ ...c, name: freeName(c.name), edited: r.theirs, where: 'browser', shareKey: null })) }
    }
    if (where === 'cloud') for (const c of made) move(c.id, 'cloud', { quiet: true })
    imp.restore = null
    nav.notify(`Restored ${n} character${n === 1 ? '' : 's'}`)
  }
  if (imp.restore.where !== 'cloud' || nav.cloudGate(go, 'Sign in to restore to the cloud.')) go()
}
nav.importStart = openStart
nav.importFile = readFile
