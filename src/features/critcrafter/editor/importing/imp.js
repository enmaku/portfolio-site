// #698: starting an import, what the import tells you, re-importing, and restoring a backup. It starts from a popover on the
// Library's Import button, and the report is a section of the planner (ImportReport).
// CritCrafter files are read and opened, backups restored (library/backup.js), and Pathbuilder characters read by id or file
// (pathbuilder.js). The report is what the engine said of the export (`rep`, on the character's row until it is finished) read
// against the character as it is now. It isn't stored: it lasts as long as the page.
import { reactive, computed, markRaw, toRaw, watch } from 'vue'
import { planRestore, restore, restores, newFolders, additionsText } from '../library/backup.js'
import { state, engine, slotText, slotById, petName, statusOf, setModifier, todos as openSlots } from '../store/index.js'
import { choicesFor, openChoice, petTodos } from '../pets/pets.js'
import { sp } from '../spells/spells.js'
import { whyDiffers } from '../../engine/pathbuilder/numbers.js'
import { lib, nav, current, guard, openDraft, forget, isDraft, freeName, save, STORAGE_TEXT, characterName } from '../library/library.js'
import { openedFile, BACKUP_FORMAT } from '../library/files.js'
import { rememberRecent } from '../../viewer/recent.js'
import { createPetAnswerStorage } from '../../viewer/petAnswers.js'
import { rules } from '../rules/rules.js'
import { readId, fetchExport, readExport, importedAs } from './pathbuilder.js'
import { isLore, skillName, titleCase } from '../../engine/text/labels.js'

export const imp = reactive({
  start: false, // the popover on the Import button
  text: '', busy: false, err: '',
  confirm: null, // { src, dup, pets } something to ask before the character opens
  restore: null, // the backup being restored
  report: false, // asks the planner to show its report again
  nonce: 0, // loads the open character again when it is replaced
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
  // What the viewer in this browser was told about this character's pets: only an id can be matched.
  const read = readExport(json, bundle, { answers: pathbuilderId && createPetAnswerStorage().answers(pathbuilderId) })
  if (read.problem) return read
  const copied = read.copied && { pets: read.copied.pets, document: markRaw(read.copied.document) }
  return { src: { from: 'pathbuilder', name: read.name, pathbuilderId, report: read.report, document: markRaw(read.document), ...(copied && { copied }) } }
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
// What the confirm asks (#931): the library character Replace mine would overwrite, and, when the two are called different
// things, the incoming import by its own name too. A first import just names itself.
export const confirmTitle = (dup, src) => {
  if (!dup) return `Import “${src.name}”`
  return dup.name === src.name ? `You already have “${dup.name}”` : `You already have “${dup.name}” (this import is “${src.name}”)`
}
// Something to ask? Only when you already have this character, or the viewer holds pet choices for it.
function ask(src) {
  const dup = src.from === 'pathbuilder' ? importedAs(lib.chars, src) : lib.chars.find((c) => c.id === src.document.id) || byName(src.name)
  if (dup || src.copied) { imp.start = false; imp.confirm = { src, dup: dup?.id || null, pets: !!src.copied } } else finish(src)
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
export function finish(src, { replace = null, pets = false } = {}) {
  imp.confirm = null; imp.start = false; imp.text = ''
  // What the new tab holds. A Pathbuilder id goes beside the character; a Pathbuilder import doesn't ask where to save until saved.
  const copied = pets ? toRaw(src.copied) : null
  const from = toRaw(copied?.document || src.document)
  const holds = (id, name) => ({
    preset: null, rep: src.report ? { ...structuredClone(toRaw(src.report)), ...(copied && { pets: [...copied.pets] }), ok: {}, before: {}, finished: false } : null, unprompted: src.from === 'pathbuilder', ...(src.pathbuilderId && { pathbuilderId: src.pathbuilderId }),
    variantsFromImport: src.from === 'pathbuilder' ? ['freeArchetype', 'ancestryParagon'].filter((k) => from.choices?.variants?.[k]) : [],
    file: markRaw({ ...from, id: id || from.id, meta: { ...from.meta, name: name || from.meta.name } }),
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
export async function finishImport() { const old = !isDraft(lib.openId); if (await save() && old) nav.notify(`Replaced “${characterName(current.value)}”`) }
// A CritCrafter file has nothing to settle, so this runs as soon as it is on screen (useOpenCharacter.js): a new character asks where to save; one that replaced yours already has a place, so with Autosave on it just saves there.
export function finishSave() {
  if (!lib.dirty) return
  if (isDraft(lib.openId)) lib.dlg = { kind: 'firstSave', imported: true }
  else if (current.value?.autosave) save().then((ok) => { if (ok) nav.notify(`Replaced “${characterName(current.value)}”`) })
}

/* ---------- the report ---------- */
export const rep = computed(() => current.value?.rep || null)
/** What the import left out of a slot: `{ slot, name, why }`, or null when nothing was. */
export const leftFor = (slotId) => rep.value?.left?.find((l) => l.slot === slotId) || null
/** Why Accept with nothing chosen cannot settle an Enter-again slot, or null when Accept can close. */
export function emptyAcceptMessage(slot) {
  const left = slot?.id && !slot.value ? leftFor(slot.id) : null
  return left ? `${left.name} can't be kept here: ${left.why}. Choose an entry first, or Cancel to leave it in Enter again.` : null
}
// Run once the imported character is on screen: what it had open then stays listed, with a check once it is settled.
export function openReport() {
  const r = rep.value
  if (!r || r.blank) return
  r.level = state.level
  r.blank = blanks()
}
// Everything still open on the character and its pets, as keys: these are what puts yellow on the page.
const blanks = () => [...openSlots.value.filter((s) => s.level <= rep.value.level).map((s) => s.id), ...petTodos.value.filter((r) => r.level <= rep.value.level).map((r) => `${r.pet}/${r.key}`)]
export const GROUPS = {
  enter: { label: 'Enter again', icon: 'edit_note', color: 'warning', css: 'var(--q-warning)', note: "Pathbuilder's version breaks the rules, so these were left empty." },
  differ: { label: 'Numbers that differ', icon: 'compare', color: 'warning', css: 'var(--q-warning)', note: 'CritCrafter follows the rules.' },
  choose: { label: 'Not chosen', icon: 'checklist', color: 'warning', css: 'var(--q-warning)', note: "Pathbuilder doesn't record these." },
  guess: { label: 'Guessed', icon: 'help', color: 'info', css: 'var(--q-info)', note: "Pathbuilder doesn't say when these were picked. Your current numbers are right either way." },
  folded: { label: 'Moved', icon: 'merge', color: 'info', css: 'var(--q-info)', note: "Pathbuilder lists these as casters of their own. Here they belong to what you already have." },
  kept: { label: 'Unsupported', icon: 'extension', color: 'info', css: 'var(--q-info)', note: "Kept as they came. They can't be edited, and their numbers aren't checked." },
}
// These can't be ticked off, only filled in. `optional`: nothing has to be there (signature spells, a pick with no place left).
export const must = (i) => (i.group === 'enter' || i.group === 'choose') && !i.optional
const sg = (n) => (n >= 0 ? '+' : '') + n
const slotTitle = (s) => (s.level > 1 ? `${s.label}, level ${s.level}` : s.label)
// A skill named as a player reads it: the export writes some Lores in lowercase ("ancient mwangi expanse") and others
// with capitals of their own ("Fey"), which are kept, and its core skills are lowercase ids (#935).
const skillTitle = (id) => (isLore(id) ? `${titleCase(id.slice(5))} Lore` : skillName(id))

// What the export had that the rules don't allow: one row a slot, or a row of its own for what has no slot here.
function enterRows(r, push) {
  const bySlot = new Map()
  const loose = (name, title, pb) => push({ id: `left:${name}`, group: 'enter', title, pb, optional: true })
  for (const l of r.left) {
    const s = l.slot && slotById(l.slot)
    if (!s) loose(l.name, l.name, 'No place for it here')
    else bySlot.set(s.id, [...(bySlot.get(s.id) || []), l])
  }
  for (const [id, found] of bySlot) {
    const s = slotById(id)
    const why = found.map((l) => l.why).filter(Boolean).join('; ')
    push({ id: `left:${id}`, group: 'enter', title: slotTitle(s), pb: found.map((l) => l.name).join(', '), ...(why && { why }), slot: id, fixed: statusOf(s) !== 'todo' })
  }
  for (const u of r.unplaced) loose(`${u.name}:${u.level}`, u.name, `${u.type}, level ${u.level}: no place for it here`)
  for (const s of r.short) if (!engine.value.byKey[`skill:${s.skill}`]) loose(s.skill, skillTitle(s.skill), 'Ranks the rules don\'t give')
}
// The custom modifiers on a number — the user's own and the one matching Pathbuilder — as the row's total adds them.
// Conditions are worked out apart (condDelta), so theirs are left out here.
const customTotal = (e) => e.lines.filter((l) => l.custom && !l.struck && !l.cond).reduce((t, l) => t + l.v, 0)
// The comparison leaves conditions out, and custom modifiers with them: a number raised by one of the user's own is
// their change, not a difference from Pathbuilder (#879). `base` is the number the rules give.
function differRows(r, push, missing) {
  for (const [k, fact] of Object.entries(r.numbers)) {
    const e = engine.value.byKey[k]
    if (!e) continue
    const v = e.value - (e.condDelta || 0); const o = pbMod(k); const base = v - customTotal(e)
    if (!o && base === fact.value) continue
    const f = (n) => (k === 'ac' || k === 'hp' || k === 'class-dc' || k === 'speed' ? n : sg(n))
    const why = whyDiffers(fact, { rank: e.rank, modifier: fact.attribute && engine.value.mods[fact.attribute[0].toUpperCase() + fact.attribute.slice(1)] })
    push({ id: k, group: 'differ', title: e.label, why, stat: k, label: e.label, wait: missing && !o, on: !!o, base: f(base), delta: fact.value - base, pb: f(fact.value) })
  }
}
// A source's spell slots that differ: its switch adds the slot modifiers that give Pathbuilder's counts.
function spellRows(r, push, missing) {
  for (const d of r.spells?.differs || []) {
    const ranks = Object.keys(d.slots).map(Number).sort((a, b) => a - b)
    const on = d.mods.length > 0 && d.mods.every((m) => pbMod(m.stat)?.delta === m.amount)
    const why = ranks.map((k) => `rank ${k}: the rules give ${d.slots[k].rules}, Pathbuilder has ${d.slots[k].pb}`).join('; ')
    push({
      // No stat of its own to inspect: the row opens the Spells tab, where the slots are (#933).
      id: `spellslots:${d.key}`, group: 'differ', title: d.title, stat: null, tab: 'Spells', label: d.title, wait: missing && !on, on,
      slots: d.slots, mods: d.mods, ...(d.cantrips && { cantrips: d.cantrips }),
      why: why || (d.cantrips ? `Cantrips: the rules give ${d.cantrips.rules}, Pathbuilder has ${d.cantrips.pb}` : ''),
    })
  }
}
export const items = computed(() => {
  const r = rep.value; if (!r?.blank || !state.slots.length) return []
  const out = []
  const push = (o) => out.push({ ...o, done: !!o.fixed || (!must(o) && !!r.ok[o.id]) })
  enterRows(r, push)
  // While a choice is still missing, a difference may only be that gap: a custom modifier made now would be wrong once it is entered.
  const locked = out.some((i) => must(i) && !i.done)
  differRows(r, push, locked)
  spellRows(r, push, locked)
  const entered = new Set(out.filter((i) => i.group === 'enter').map((i) => i.slot))
  // What the import left open, plus anything a choice made since has opened, until the import is finished.
  for (const k of new Set([...r.blank, ...(r.finished ? [] : blanks())])) {
    const [pet, key] = k.split('/')
    if (key) { const c = choicesFor(pet).find((x) => x.key === key); if (c) push({ id: k, group: 'choose', title: c.label.replace(/ \(.*\)$/, ''), pb: petName(pet), cc: c.value || 'Empty', pet, key, fixed: c.status !== 'todo' }); continue }
    const s = slotById(k)
    if (s && !entered.has(k)) push({ id: k, group: 'choose', title: s.label, pb: `Level ${s.level}`, cc: slotText(s) || 'Empty', slot: k, fixed: statusOf(s) !== 'todo' })
  }
  for (const c of sp.casters) {
    if (!c.engine || c.type !== 'spontaneous' || !c.canSign) continue
    const marked = Object.values(c.sig || {}).flat()
    push({ id: `signature:${c.key}`, group: 'choose', title: 'Signature spells', pb: c.name, cc: marked.join(', ') || 'None', tab: 'Spells', optional: true, fixed: marked.length > 0 })
  }
  for (const id of r.guessed) {
    const s = slotById(id)
    if (s && !entered.has(id)) push({ id: `guess:${id}`, group: 'guess', title: slotTitle(s), pb: 'Not recorded', cc: slotText(s) || 'Empty', slot: id, fixed: !s.guessed })
  }
  // A variant rule the export only gives away (#674): recognised from Pathbuilder's totals, so a guess.
  for (const id of r.guessedVariants || []) {
    const v = VARIANT_NAMES[id]
    if (v) push({ id: `guess:${id}`, group: 'guess', title: v, pb: 'Guessed from the totals', cc: 'On', settings: true })
  }
  for (const s of state.slots.filter((x) => x.unsupported)) push({ id: `kept:${s.id}`, group: 'kept', title: s.unsupported, pb: `${s.label}, level ${s.level}`, cc: 'Kept', slot: s.id })
  for (const k of r.petKept || []) push({ id: `kept:${k.pet}:${k.name}`, group: 'kept', title: k.name, pb: petName(k.pet), cc: 'Kept', tab: 'Pets' })
  // Gear the rules don't have, a container among it (#676, #799): kept as it came, in the Gear tab.
  // Runes the export put on one are named, since a kept item holds none (#909).
  for (const k of r.gearKept || []) push({ id: `kept:item:${k.name}`, group: 'kept', title: k.name, pb: k.runes ? `Gear, runes not brought over: ${k.runes}` : 'Gear', cc: 'Kept', tab: 'Gear' })
  // A rune the rules lack on an item they have is no item of the character's: the row names the item it was on (#917).
  for (const k of r.runesLost || []) push({ id: `kept:rune:${k.item}:${k.name}`, group: 'kept', title: k.name, pb: `Rune on the ${k.item}, not brought over`, cc: 'Not brought over', tab: 'Gear' })
  for (const g of r.spells?.guessed || []) push({ id: `spellguess:${g.key}`, group: 'guess', title: g.title, pb: 'Not recorded', cc: g.why.join('; '), tab: 'Spells' })
  // Pathbuilder's pseudo-casters, read into what the character already has (F-spells-07).
  for (const f of r.spells?.folded || []) push({ id: `folded:${f.name}`, group: 'folded', title: f.name, pb: `Now in ${f.into}: ${f.spells.join(', ')}`, tab: f.name === 'Eidolon' ? 'Pets' : 'Spells', fixed: true })
  const keptKeys = new Map()
  const keptId = (base) => {
    const n = (keptKeys.get(base) || 0) + 1
    keptKeys.set(base, n)
    return n === 1 ? base : `${base}:${n}`
  }
  ;(r.spells?.kept || []).forEach((k, i) => {
    const base = k.kind === 'caster' ? `kept:${k.kind}:${k.key || i}` : `kept:${k.kind}:${k.key || i}:${k.name}`
    push({
      id: keptId(base), group: 'kept', title: k.name, pb: k.kind === 'caster' ? 'Caster, kept as imported' : k.from || 'Focus', cc: 'Kept', tab: 'Spells',
    })
  })
  return out
})
export const left = computed(() => items.value.filter((i) => !i.done).length)
export const tickable = computed(() => items.value.some((i) => !i.done && !i.wait && !must(i)))
// Flagged picks sit in Needs attention (every level of it), and hold the import back like the report's own items.
export const flags = computed(() => (rep.value ? state.slots.filter((s) => ['unmet', 'unchecked', 'shaky'].includes(statusOf(s))).length : 0))
export const inGroup = (g) => items.value.filter((i) => i.group === g)
// What a report row shows under its name: the one thing that tells two rows of one name apart (#936).
export const rowCaption = (i) => (i.group === 'differ' ? '' : i.group === 'guess' ? i.cc : i.group === 'choose' && i.done ? `${i.pb}: ${i.cc}` : i.pb)
const titleCounts = computed(() => { const n = new Map(); for (const i of items.value) n.set(i.title, (n.get(i.title) || 0) + 1); return n })
/** The accept button's accessible name: the row's own name, with its caption when another row has the same name. */
export const acceptName = (i) => (titleCounts.value.get(i.title) > 1 && rowCaption(i) ? `Accept ${i.title}, ${rowCaption(i)}` : `Accept ${i.title}`)
export const ok = (i) => { rep.value.ok[i.id] = !rep.value.ok[i.id] }
export const okAll = () => { for (const i of items.value) if (!must(i) && !i.wait) rep.value.ok[i.id] = true }
// Matching Pathbuilder is a custom modifier labelled as such, the difference from the rules; taking it off restores the user's own.
const PB_LINE = 'Custom modifier, to match Pathbuilder'
/** The variant rules the import can only guess at, as the Settings panel names them. */
const VARIANT_NAMES = { abp: 'Automatic bonus progression', proficiencyWithoutLevel: 'Proficiency without level' }
const pbMod = (stat) => state.overrides.find((o) => o.stat === stat && o.label === PB_LINE)
export const sgn = sg
export function matchPb(i, on) {
  if (on === i.on || (on && i.wait)) return
  // A source's slots: one modifier for each rank that differs.
  if (i.mods) {
    for (const m of i.mods) {
      const rank = m.stat.split(':').pop()
      const had = pbMod(m.stat) ? rep.value.before[m.stat] || 0 : state.overrides.find((o) => o.stat === m.stat)?.delta ?? 0
      rep.value.before[m.stat] = had
      setModifier(m.stat, on ? had + m.amount : had, `${i.title} rank ${rank}`, PB_LINE)
    }
    return
  }
  const had = pbMod(i.stat) ? rep.value.before[i.stat] || 0 : state.overrides.find((o) => o.stat === i.stat)?.delta ?? 0
  rep.value.before[i.stat] = had
  // The row's delta is Pathbuilder's number less the number the rules give, so it is the whole modifier it takes.
  if (on) setModifier(i.stat, i.delta, i.title, PB_LINE)
  else setModifier(i.stat, had, i.title)
}
// A row opens what fixes or explains it: the choice's own dialog, the stat's detail dialog, or the tab that holds it. No scrolling.
export function goTo(i) {
  if (i.stat) state.inspect = i.stat
  else if (i.pet) openChoice(i.pet, i.key)
  else if (i.settings) state.settingsOpen = true
  else if (i.tab) state.refTabReq = i.tab
  else if (i.slot) state.picking = i.slot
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
    const addedFolders = newFolders(plan).length
    const { done, replaced } = await restore(plan)
    plan.busy = false
    // A replaced character that is on screen with nothing unsaved is loaded again; one with changes asks when it is saved.
    if (replaced.includes(lib.openId) && !lib.dirty) { forget(lib.openId); imp.nonce++ }
    const failed = plan.rows.filter((r) => r.why && r.state !== 'bad').length
    // What couldn't be stored stays in the dialog, with the reason.
    if (!failed && imp.restore === plan) imp.restore = null
    const words = additionsText(done, addedFolders)
    const said = words ? `Restored ${words}` : 'Nothing restored'
    nav.notify(failed ? `${said}. ${failed} not restored.` : said, failed ? 'info' : undefined)
  }
  const toCloud = imp.restore.where === 'cloud' && imp.restore.rows.some((r) => restores(r) && r.pick !== 'theirs')
  if (!toCloud || nav.cloudGate(go, 'Sign in to restore to the cloud.')) go()
}
nav.importStart = openStart
nav.importing = () => !!rep.value && !rep.value.finished
nav.unfinished = () => (nav.importing() ? left.value + flags.value : 0)
nav.importFile = readFile
