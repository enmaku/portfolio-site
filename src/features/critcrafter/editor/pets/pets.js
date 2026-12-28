// #663: the pets' choices as rows, and the setter. They are the engine's.
import { computed } from 'vue'
import { state, apply, view, petKind } from '../store/index.js'

export const PET_ORDER = ['eidolon', 'companion', 'construct', 'follower', 'swarm', 'horde', 'familiar']
const rank = (id) => PET_ORDER.indexOf(petKind(id))
export const petIds = () => Object.keys(state.pets).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))
const ICON = { companion: 'pets', construct: 'precision_manufacturing', familiar: 'bolt', eidolon: 'auto_awesome', follower: 'shield', swarm: 'bug_report', horde: 'groups' }
// Kind colours (the familiar's is the prepared-spell bolt's amber); the follower's is deep purple, the swarm's lime, the horde's grey-blue.
const TINT = { companion: 'text-green-5', construct: 'text-cyan-5', familiar: 'text-amber ep-kind-bolt', eidolon: 'text-blue-5', follower: 'text-deep-purple-4', swarm: 'text-lime-5', horde: 'text-blue-grey-4' }
export const iconOf = (id) => ICON[petKind(id)]
export const iconTint = (id) => TINT[petKind(id)] || ''

/**
 * Every choice a pet has, in level order: see engine/pets. kind: name | text | single | multi | boosts | info. `level` is the
 * character level the choice arrives at; `source` is what grants it.
 */
export const choicesFor = (id) => view.value?.pets.find((p) => p.key === id)?.choices || []
export const petTodos = computed(() => petIds().flatMap((id) => choicesFor(id).filter((r) => r.status === 'todo')))
export const STATUS_ICON = { ok: 'check', todo: 'radio_button_unchecked', planned: 'schedule' }
/**
 * A choice row still waiting for an answer: a required one (status todo), or an optional or name row with nothing chosen.
 * Info rows and planned rows are not choices yet; optional rows stay out of `petTodos`, so they never block.
 */
export const unanswered = (r) => r.kind !== 'info' && (r.status === 'todo' || (r.status === 'ok' && !r.value))
export const rowIcon = (r) => (r.kind === 'info' ? 'info' : unanswered(r) ? STATUS_ICON.todo : r.status === 'planned' ? STATUS_ICON.planned : STATUS_ICON.ok)
export const rowColor = (r) => (unanswered(r) ? 'warning' : r.status === 'ok' && r.kind !== 'info' ? 'positive' : 'grey-6')
/**
 * What a row's answer reads. A row with more picked than its `count` allows asks which to keep ("choose 2 of 3"): the
 * player has to remove one, so "choose more" would point the wrong way (a specific familiar can leave 3 of 2).
 */
export const choiceText = (r) => {
  if (!r.value) return r.status === 'planned' ? 'Not chosen yet' : 'Not chosen'
  const over = (r.selected?.length ?? 0) - (r.count ?? 0) > 0
  if (over) return `${r.value} · choose ${r.count} of ${r.selected.length}`
  if (r.clash) return `${r.value} · choose a different skill`
  return r.short ? `${r.value} · choose more` : r.value
}
/** How many choice rows of a pet have no answer yet, for the Choices header and its default-open state. */
export const petUnansweredCount = (id) => choicesFor(id).filter(unanswered).length

/** Set one choice. An option is named as the screens show it. */
export function setChoice(id, key, value) {
  const choice = choicesFor(id).find((r) => r.key === key)
  const idOf = (name) => choice.options.find((o) => o.name === name).id
  const option = choice.kind === 'name' || choice.kind === 'text' ? value : value === null ? null : Array.isArray(value) ? value.map(idOf) : idOf(value)
  apply({ type: 'pet', pet: id, choice: key, value: option })
}
/** The rows the level walk steps through: names, sub-rows and information-only rows are opened from the card (#1051). */
export const walkRows = (id) => choicesFor(id).filter((r) => r.kind !== 'name' && r.kind !== 'info' && !r.sub)
export const openChoice = (id, key) => { state.petChoice = { pet: id, key } }
