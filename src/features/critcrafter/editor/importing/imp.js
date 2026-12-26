// #698: starting an import, what the import tells you, re-importing, and restoring a backup. It starts from a popover on the
// Library's Import button, and the report is a section of the planner (ImportReport).
// CritCrafter files are read and opened, backups restored (library/backup.js), and Pathbuilder characters read by id or file
// (pathbuilder.js). The report below is still the sample's: a real import doesn't open it yet.
import { reactive, computed, markRaw, toRaw, watch } from 'vue'
import { planRestore, restore, restores, newFolders } from '../library/backup.js'
import { state, engine, slotText, slotById, petName, statusOf, setModifier, todos as openSlots, issues as flagged } from '../store/index.js'
import { GUESSED } from '../store/samples.js'
import { choicesFor, openChoice, petTodos, setChoice } from '../pets/pets.js'
import { lib, nav, current, guard, openDraft, forget, isDraft, freeName, save, STORAGE_TEXT } from '../library/library.js'
import { openedFile, BACKUP_FORMAT } from '../library/files.js'
import { rememberRecent } from '../../viewer/recent.js'
import { rules } from '../rules/rules.js'
import { readId, fetchExport, readExport, importedAs } from './pathbuilder.js'

export const imp = reactive({
  start: false, // the popover on the Import button
  text: '', busy: false, err: '',
  confirm: null, // { src, dup, pets } something to ask before the character opens
  restore: null, // the backup being restored
  report: false, // asks the planner to show its report again
  nonce: 0, // reruns the toy preset when the open character is replaced
  drag: false,
})

const byName = (n) => lib.chars.find((c) => c.name === n)

/* ---------- starting ---------- */
export function openStart(text = '') { imp.text = text; imp.err = ''; imp.busy = false; imp.start = true }
// An import needs the rules to read the export against.
const withRules = () => new Promise((resolve) => {
  rules.start()
  const stop = watch([rules.ready, () => rules.state.failed], ([ready, failed]) => {
    if (!ready && !failed) return
    queueMicrotask(() => stop())
    resolve(ready ? rules.bundle.value : null)
  }, { immediate: true })
})
async function readPathbuilder(json, pathbuilderId = null) {
  const bundle = await withRules()
  if (!bundle) return { problem: "The rules didn't load. Try again." }
  const read = readExport(json, bundle)
  return read.problem ? read : { src: { from: 'pathbuilder', name: read.name, pathbuilderId, document: markRaw(read.document) } }
}
export async function submitId(text = imp.text) {
  if (imp.busy) return
  imp.text = text; imp.err = ''
  const typed = readId(text)
  if (typed.problem) { imp.err = typed.problem; return }
  imp.busy = true
  const got = await fetchExport(typed.id)
  const read = got.problem ? got : await readPathbuilder(got.json, typed.id)
  imp.busy = false
  if (read.problem) { imp.err = read.problem; return }
  rememberRecent(typed.id, read.src.name)
  ask(read.src)
}
// Something to ask? Only when you already have this character.
function ask(src) {
  const dup = src.from === 'pathbuilder' ? importedAs(lib.chars, src) : lib.chars.find((c) => c.id === src.document.id) || byName(src.name)
  if (dup) { imp.start = false; imp.confirm = { src, dup: dup.id } } else finish(src)
}
// A file from the picker or dropped on the page.
export function readFile(file) {
  file.text().then(async (t) => {
    const { document, json, problem } = openedFile(t)
    imp.start = false
    if (problem) { nav.notify(problem, 'info'); return }
    if (document) { ask({ from: 'native', name: document.meta.name || 'Unnamed character', document: markRaw(document) }); return } // raw: the engine clones it
    if (json.format === BACKUP_FORMAT) { startRestore(json); return }
    const read = await readPathbuilder(json)
    if (read.problem) nav.notify(read.problem, 'info')
    else ask(read.src)
  }, () => nav.notify("That file couldn't be read.", 'info'))
}
export function finish(src, { replace = null } = {}) {
  imp.confirm = null; imp.start = false; imp.text = ''
  // What the new tab holds. A Pathbuilder id goes beside the character; a Pathbuilder import doesn't ask where to save until saved.
  const holds = (id, name) => ({
    preset: null, rep: null, unprompted: src.from === 'pathbuilder', ...(src.pathbuilderId && { pathbuilderId: src.pathbuilderId }),
    file: markRaw({ ...toRaw(src.document), id: id || src.document.id, meta: { ...src.document.meta, name: name || src.document.meta.name } }),
  })
  if (!replace) {
    const name = byName(src.name) ? freeName(src.name) : src.name
    imp.nonce++; openDraft({ name, ...holds(null, name) }); return
  }
  const into = () => {
    forget(replace)
    nav.open(replace) // puts another character on screen away first
    const c = lib.chars.find((x) => x.id === replace); Object.assign(c, holds(replace)); lib.dirty = true; imp.nonce++
  }
  // Replacing throws away what is unsaved in that character's tab: ask first.
  if (replace === lib.openId) guard(into); else into()
}

// The Finish import button: the same as the save button, which works too once nothing is left.
export async function finishImport() { const old = !isDraft(lib.openId); if (await save() && old) nav.notify(`Replaced “${current.value.name}”`) }
// A CritCrafter file has nothing to settle, so this runs as soon as it is on screen (useOpenCharacter.js): a new character asks where to save; one that replaced yours already has a place, so with Autosave on it just saves there.
export function finishSave() {
  if (!lib.dirty) return
  if (isDraft(lib.openId)) lib.dlg = { kind: 'firstSave', imported: true }
  else if (current.value?.autosave) save().then((ok) => { if (ok) nav.notify(`Replaced “${current.value.name}”`) })
}

/* ---------- the report ---------- */
export const rep = computed(() => current.value?.rep || null)
// Run by the editor root after the sample opens with its background boosts left out (openPreset, reviewing), for a character that came from Pathbuilder.
export function applyReport() {
  if (!rep.value) { return }
  const e = engine.value.byKey
  const was = { ac: e.ac.value + 1, 'save:fortitude': e['save:fortitude'].value - 1 }
  // Copied from the viewer: the answers Pathbuilder doesn't record, here the skill of Whiskers' Skilled ability.
  if (rep.value.pets && state.pets.familiar) setChoice('familiar', 'skill:0', 'Society')
  rep.value.was = was
  rep.value.level = state.level
  rep.value.blank = blanks()
  rep.value.first = Object.fromEntries(GUESSED.map((id) => [id, slotText(slotById(id))]))
}
// Everything still open on the character and its pets, as keys: these are what puts yellow on the page.
const blanks = () => [...openSlots.value.filter((s) => s.id !== 'boosts-1' && s.level <= rep.value.level).map((s) => s.id), ...petTodos.value.filter((r) => r.level <= rep.value.level).map((r) => `${r.pet}/${r.key}`)]
export const GROUPS = {
  enter: { label: 'Enter again', icon: 'edit_note', color: 'warning', css: 'var(--q-warning)', note: "Pathbuilder's version breaks the rules, so these were left empty." },
  differ: { label: 'Numbers that differ', icon: 'compare', color: 'warning', css: 'var(--q-warning)', note: 'CritCrafter follows the rules.' },
  choose: { label: 'Not chosen', icon: 'checklist', color: 'warning', css: 'var(--q-warning)', note: "Pathbuilder doesn't record these." },
  guess: { label: 'Guessed', icon: 'help', color: 'info', css: 'var(--q-info)', note: "Pathbuilder doesn't say when these were picked. Your current numbers are right either way." },
  kept: { label: 'Unsupported', icon: 'extension', color: 'info', css: 'var(--q-info)', note: "Kept as they came. They can't be edited, and their numbers aren't checked." },
}
// These can't be ticked off, only filled in.
export const must = (g) => g === 'enter' || g === 'choose'
const sg = (n) => (n >= 0 ? '+' : '') + n
export const items = computed(() => {
  const r = rep.value; if (!r?.was || !state.slots.length) return []
  const sl = slotById
  const e = engine.value.byKey; const out = []
  const push = (o) => out.push({ ...o, done: !!o.fixed || (!must(o.group) && !!r.ok[o.id]) })
  // While a choice is still missing, a difference may only be that gap: a custom modifier made now would be wrong once it is entered.
  const missing = !!sl('boosts-1') && statusOf(sl('boosts-1')) === 'todo'
  if (sl('boosts-1')) push({ id: 'boosts-1', group: 'enter', title: 'Background ability boosts', pb: 'Intelligence twice', cc: statusOf(sl('boosts-1')) === 'todo' ? 'Empty' : 'Entered', slot: 'boosts-1', fixed: statusOf(sl('boosts-1')) !== 'todo' })
  // The comparison leaves conditions out. `base` is CritCrafter's number without the modifier that matches Pathbuilder.
  const d = (k, label, flat, why) => {
    const v = e[k].value - (e[k].condDelta || 0); const o = pbMod(k); const add = o ? o.delta - (r.before?.[k] || 0) : 0; const f = (n) => (flat ? n : sg(n))
    push({ id: k, group: 'differ', title: label, why, stat: k, label, wait: missing && !o, on: !!o, base: f(v - add), delta: o ? add : r.was[k] - v, pb: f(r.was[k]), cc: f(v), fixed: false })
  }
  d('ac', 'Armor Class', true, 'Pathbuilder adds a bonus with no source')
  d('save:fortitude', 'Fortitude', false, 'Pathbuilder misses the level 5 increase')
  // What the import left open, plus anything a choice made since has opened, until the import is finished.
  for (const k of new Set([...r.blank, ...(r.finished ? [] : blanks())])) {
    const [pet, key] = k.split('/')
    if (key) { const c = choicesFor(pet).find((x) => x.key === key); if (c) push({ id: k, group: 'choose', title: c.label.replace(/ \(.*\)$/, ''), pb: petName(pet), cc: c.value || 'Empty', pet, key, fixed: c.status !== 'todo' }) }
    else if (sl(k)) push({ id: k, group: 'choose', title: sl(k).label, pb: `Level ${sl(k).level}`, cc: slotText(sl(k)) || 'Empty', slot: k, fixed: statusOf(sl(k)) !== 'todo' })
  }
  for (const [id, L] of [['skill-increase-3', 3], ['skill-increase-5', 5]]) if (sl(id)) push({ id, group: 'guess', title: `Skill increase, level ${L}`, pb: 'Not recorded', cc: slotText(sl(id)) || 'Empty', slot: id, fixed: slotText(sl(id)) !== r.first[id] })
  push({ id: 'skill-4', group: 'kept', title: 'Impulse Junkie', pb: 'Skill feat, level 4', cc: 'Kept', slot: 'skill-4' })
  push({ id: 'elem', group: 'kept', title: 'Elementalist', pb: 'Spellcaster', cc: 'Kept', tab: 'Spells' })
  push({ id: 'horn', group: 'kept', title: 'Gunpowder horn', pb: 'Gear', cc: 'Kept', tab: 'Gear' })
  push({ id: 'capt', group: 'kept', title: 'Captain Dedication', pb: 'Follower', cc: 'Kept', tab: 'Pets' })
  return out
})
export const left = computed(() => items.value.filter((i) => !i.done).length)
export const tickable = computed(() => items.value.some((i) => !i.done && !i.wait && !must(i.group)))
// Flagged picks sit in Needs attention, and hold the import back like the report's own items.
export const flags = computed(() => (rep.value ? flagged.value.filter((s) => s.level <= rep.value.level).length : 0))
export const inGroup = (g) => items.value.filter((i) => i.group === g)
export const ok = (i) => { rep.value.ok[i.id] = !rep.value.ok[i.id] }
export const okAll = () => { for (const i of items.value) if (!must(i.group) && !i.wait) rep.value.ok[i.id] = true }
// Matching Pathbuilder is a custom modifier labelled as such, on top of any the user already had; taking it off restores theirs.
const PB_LINE = 'Custom modifier, to match Pathbuilder'
const pbMod = (stat) => state.overrides.find((o) => o.stat === stat && o.label === PB_LINE)
export const sgn = sg
export function matchPb(i, on) {
  if (on === i.on || (on && i.wait)) return
  const had = pbMod(i.stat) ? rep.value.before?.[i.stat] || 0 : state.overrides.find((o) => o.stat === i.stat)?.delta ?? 0
  ;(rep.value.before ??= {})[i.stat] = had
  if (on) setModifier(i.stat, had + i.delta, i.title, PB_LINE)
  else setModifier(i.stat, had, i.title)
}
// A row opens what fixes or explains it: the choice's own dialog, the stat's detail dialog, or the tab that holds it. No scrolling.
export function goTo(i) {
  if (i.stat) state.inspect = i.stat
  else if (i.pet) openChoice(i.pet, i.key)
  else if (i.tab) state.refTabReq = i.tab
  else state.picking = i.slot
}

/* ---------- restoring a backup ---------- */
async function startRestore(json) {
  imp.start = false
  let plan
  try { plan = await planRestore(json) } catch (error) { console.error(error); nav.notify(`Not restored. ${STORAGE_TEXT[error.code] || STORAGE_TEXT.unavailable}`, 'info'); return }
  if (plan.problem) { nav.notify(plan.problem, 'info'); return }
  imp.restore = { ...plan, json: markRaw(json), busy: false }
}
export const restoreCount = computed(() => imp.restore?.rows.filter(restores).length || 0)
export const canRestore = computed(() => !!imp.restore && !imp.restore.busy && (restoreCount.value > 0 || newFolders(imp.restore).length > 0))
export function doRestore() {
  const go = async () => {
    const plan = imp.restore
    if (!plan || plan.busy) return
    plan.busy = true
    // Signed in or out since the file was read: what clashes may be another matter now, so show it again first.
    if (plan.signedIn !== lib.signedIn) {
      const was = plan.rows.map((r) => `${r.key} ${r.state} ${!!r.unread}`).join()
      await startRestore(plan.json)
      if (!imp.restore) return
      imp.restore.where = plan.where
      if (imp.restore.rows.map((r) => `${r.key} ${r.state} ${!!r.unread}`).join() !== was) return
      doRestore(); return
    }
    const { done, replaced } = await restore(plan)
    plan.busy = false
    // A replaced character that is on screen with nothing unsaved is loaded again; one with changes asks when it is saved.
    if (replaced.includes(lib.openId) && !lib.dirty) { forget(lib.openId); imp.nonce++ }
    const failed = plan.rows.filter((r) => r.why && r.state !== 'bad').length
    // What couldn't be stored stays in the dialog, with the reason.
    if (!failed && imp.restore === plan) imp.restore = null
    const said = `Restored ${done} character${done === 1 ? '' : 's'}`
    nav.notify(failed ? `${said}. ${failed} not restored.` : said, failed ? 'info' : undefined)
  }
  const toCloud = imp.restore.where === 'cloud' && imp.restore.rows.some((r) => restores(r) && r.pick !== 'theirs')
  if (!toCloud || nav.cloudGate(go, 'Sign in to restore to the cloud.')) go()
}
nav.importStart = openStart
nav.importing = () => !!rep.value && !rep.value.finished
nav.unfinished = () => (nav.importing() ? left.value + flags.value : 0)
nav.importFile = readFile
