// The plan's choices as the screens see them, and the ways to change them. The rules are the engine's: nothing here decides
// what is allowed.
import { computed, reactive } from 'vue'
import { state } from './state.js'
import { view, apply, keep, draft, repairs } from './session.js'
import { LEVELS, skillId } from '../../engine/index.js'
export { LEVELS }
import { plainText } from './plainText.js'

// fresh: the level just reached (its button is marked New). broke: what the last change flagged or removed, for a toast.
export const lv = reactive({ fresh: null, broke: null })

/* ---------- reading ---------- */
export const slotById = (id) => state.slots.find((s) => s.id === id)
export const statusOf = (s) => s.status
export const slotText = (s) => s.text
/** An accepted warning counts as fine. */
export function slotStatus(s) { const st = statusOf(s); return st === 'acked' ? 'ok' : st }
/**
 * What a plan row says it has. #855: a step with some of its answers in place but more to choose (the class's key attribute
 * before any boost is assigned) still says "not selected" as an empty one does, or its text alone would read as answered.
 * The shared view says nothing about status (#709), so it leaves the words off.
 */
export function rowAnswer(s, readOnly = false) {
  const text = slotText(s)
  if (!text) return 'not selected'
  return readOnly || statusOf(s) !== 'todo' ? text : `${text}, not selected`
}
const upToNow = (s) => s.level <= state.level
/** Flagged picks, and open choices, up to the current level. */
export const issues = computed(() => state.slots.filter((s) => upToNow(s) && ['unmet', 'unchecked', 'shaky'].includes(statusOf(s))))
export const todos = computed(() => state.slots.filter((s) => upToNow(s) && statusOf(s) === 'todo'))
/** The step a level button opens: the level's first unfinished one, its first one when all are done, or null when it has none (no class yet). */
export function firstStep(level) {
  const steps = state.slots.filter((s) => s.level === level)
  return steps.find((s) => statusOf(s) === 'todo') || steps[0] || null
}
/** For the details' deity field: the listed names, and the class's deity when it has one (that one is the character's). */
export const deity = computed(() => ({
  names: view.value?.book.list('deity').map((e) => e.name) || [],
  fromClass: view.value?.deity?.from === 'class' ? view.value.deity.name : null,
}))
/** The details as the sheet shows them. */
export const shownDetails = computed(() => ({ ...state.ch.details, ...(deity.value.fromClass ? { deity: deity.value.fromClass } : {}) }))
export const STATUS_TEXT = { unmet: 'Prerequisite not met', unchecked: 'Prerequisite not checked', shaky: 'Leans on a flagged pick', unsupported: 'Unsupported (kept as imported)', todo: 'Choose' }
export const explain = (s) => s.problems.map((p) => `${p.text}: ${p.why}`).join('; ')
// What Needs attention calls a row: its answer ("Intimidation") when no other flagged row has that name, else the choice's own label ("Natural Skill: skill one").
const shortName = (s) => (['pick', 'feat', 'sub', 'skill'].includes(s.kind) && s.text) || s.label
export const attentionName = (s, all) => (all.some((x) => x !== s && shortName(x) === shortName(s)) ? s.label : shortName(s))
/* ---------- repairs ---------- */
/** The repairs for a slot's pick, or for an entry staged there, as buttons: `run` changes the character, `open` shows another step. */
function fixesFor(s, entry) {
  const pick = entry && entry !== s.ref ? [{ type: 'choose', slot: s.id, value: entry }] : []
  return repairs(s.id, entry).map(({ text, label, danger, actions, open }) => ({
    // The repair is kept; taking the staged entry belongs to the step, so cancelling the dialog drops it.
    text, label, danger, open, run: () => { for (const a of actions || []) keep(a); for (const a of pick) apply(a) },
  }))
}
const withFixes = (list, fixes) => list.map((p) => ({ ...p, fixes: fixes.filter((f) => f.text === p.text) }))
/** What is wrong with a pick, with the repairs the screens offer. */
export const problemsOf = (s) => (s.problems.length ? withFixes(s.problems, fixesFor(s)) : [])
/** A picker entry's prerequisites, each with what would meet it. */
export const checksOf = (s, option) => (option.checks.some((c) => c.ok === false) ? withFixes(option.checks, fixesFor(s, option.id)) : option.checks)
/** The later picks whose prerequisites name an entry taken in this slot. */
export const neededBy = (s, entry) => view.value.neededBy(s.id, entry).map(({ id, level, label, text }) => ({ id, level, label, text }))

/* ---------- pickers ---------- */
/** Every entry for a slot: { id, name, lvl, traits, src, text(), status, why, checks }. */
export function optionsFor(s) {
  return (view.value.choice(s.id)?.options || []).map((o) => ({
    id: o.id, name: o.name, lvl: o.entry.system.level?.value ?? 1, traits: [...(o.entry.system.traits?.rarity && o.entry.system.traits.rarity !== 'common' ? [o.entry.system.traits.rarity] : []), ...(o.entry.system.traits?.value || [])],
    src: o.entry.title, status: o.status, why: o.why, checks: o.checks, text: () => plainText(o.entry),
  }))
}
/** A picker's answer in names, as the engine takes it. */
function answer(s, value) {
  if (value === null || value === undefined) return null
  if (s.kind === 'pick' || s.kind === 'feat') return view.value.choice(s.id).options.find((o) => o.name === value || o.id === value)?.id || value
  if (s.kind === 'skills') return value.map(skillId)
  if (s.kind === 'skill') return skillId(value)
  // A held answer the rules no longer offer is in no option list: the name it is shown by stands for the stored one.
  if (s.kind === 'sub') return view.value.choice(s.id).options.find((o) => o.name === value)?.id || (value === s.value ? view.value.slot(s.id).value : value)
  return JSON.parse(JSON.stringify(value)) // boosts by group, or language names
}
const choose = (s, value) => ({ type: 'choose', slot: s.id, value: answer(s, value) })
/** What a boosts, skills, languages or inner choice's panel shows for an answer not applied yet: the engine's `choice`, ranks as 0 to 8. */
export function choiceFor(s, staged) {
  const c = draft(choose(s, staged)).choice(s.id)
  return c.options ? { ...c, options: c.options.map((o) => (o.rank === undefined ? o : { ...o, rank: o.rank * 2 })) } : c
}
export const filled = (s, staged) => choiceFor(s, staged).filled

/* ---------- changing ---------- */
function change(s, action) {
  const done = apply(action)
  const broken = done.flagged.filter((id) => id !== s.id)
  lv.broke = broken.length || done.removed.length ? { label: done.label, broken, gone: done.removed, at: Date.now() } : null
}
export const setPick = (s, value) => change(s, choose(s, value))
/** #867: a pick whose granted slot the plan no longer has (an orphaned feat) has nothing to choose for: clearing it deletes the pick,
 *  as the "Remove this choice" repair does. */
export const clearSlot = (s) => (view.value.choice(s.id) ? change(s, { type: 'choose', slot: s.id, value: null }) : removePicks([s]))
export const ackSlot = (s) => apply({ type: 'acknowledge', slot: s.id })
export function setLevel(n) {
  const was = state.level
  if (apply({ type: 'setLevel', level: n }).changed) lv.fresh = state.level > was ? state.level : null
}
export const setDetails = ({ name, ...details }) => apply({ type: 'setDetails', name: name || '', details })
/** One custom modifier per stat (replaces any earlier one); 0 removes it. `name` words the history entry, `label` the Breakdown line, `note` says why. */
export const setModifier = (stat, amount, name, label, note) => apply({ type: 'setModifier', stat, amount, name, label, note })
export const setVariant = (key, on, name) => apply({ type: 'setVariant', key, on, name })
export const removePicks = (slots) => apply({ type: 'remove', slots: slots.map((s) => s.id) })
