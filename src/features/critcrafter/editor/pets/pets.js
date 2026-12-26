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

/** Set one choice. An option is named as the screens show it. */
export function setChoice(id, key, value) {
  const choice = choicesFor(id).find((r) => r.key === key)
  const idOf = (name) => choice.options.find((o) => o.name === name).id
  const option = choice.kind === 'name' || choice.kind === 'text' ? value : value === null ? null : Array.isArray(value) ? value.map(idOf) : idOf(value)
  apply({ type: 'pet', pet: id, choice: key, value: option })
}
export const openChoice = (id, key) => { state.petChoice = { pet: id, key } }
