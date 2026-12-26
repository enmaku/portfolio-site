// #663: the pets' choices as rows, and the setters. An animal companion's are the engine's. Toy rules for the familiar, the eidolon
// and the follower: the granting feats and their levels are illustrative.
import { computed } from 'vue'
import { state, apply, view, petName, petKind, SKILLS, ABILS } from '../store/index.js'
import { toRecord, TOY_KINDS } from '../store/toy/petRecords.js'
import { FAMILIAR_ABILITIES, FA_BY, DAMAGE_TYPES, FAMILIAR_FORMS, EIDOLON_TYPES, FOLLOWER_TYPES, EVOLUTION_FEATS } from './petData.js'

export const PET_ORDER = ['eidolon', 'companion', 'follower', 'familiar']
const rank = (id) => PET_ORDER.indexOf(petKind(id))
export const petIds = () => Object.keys(state.pets).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))
const ICON = { companion: 'pets', familiar: 'bolt', eidolon: 'auto_awesome', follower: 'shield' }
// Kind colours (the familiar's is the prepared-spell bolt's amber); the follower's is deep purple.
const TINT = { companion: 'text-green-5', familiar: 'text-amber ep-kind-bolt', eidolon: 'text-blue-5', follower: 'text-deep-purple-4' }
export const iconOf = (id) => ICON[petKind(id)]
export const iconTint = (id) => TINT[petKind(id)] || ''

// Familiar abilities a day: 2, +1 from the toy wizard familiar thesis, +2 from Enhanced Familiar (toy class feat at 6).
export const abilityCount = () => 3 + (state.level >= 6 ? 2 : 0)
const familiarSpeeds = (f) => ['land', ...(f.abilities.includes('Flier') ? ['fly'] : []), ...(f.abilities.includes('Climber') ? ['climb'] : []), ...(f.abilities.includes('Amphibious') ? ['swim'] : [])]

const opt = (name, fx, extra = {}) => ({ name, fx, ...extra })
const list = (arr) => arr.join(', ')

/**
 * Every choice a pet has, in level order. kind: name | single | multi | boosts | info. `level` is the character level
 * the choice arrives at; `source` is what grants it (in the real editor, a feat or class feature in the plan).
 */
export function choicesFor(id) {
  const own = view.value?.pets.find((p) => p.key === id)
  if (own) return own.choices
  const p = state.pets[id]
  if (!p) return []
  const rows = []
  const row = (r) => rows.push({ pet: id, imported: !!p.imported, ...r })
  if (id === 'familiar') {
    const n = abilityCount()
    row({ key: 'name', level: 1, label: 'Name', kind: 'name', value: p.name })
    row({ key: 'form', level: 1, label: 'Form', kind: 'single', value: p.form, source: 'Familiar (Wizard arcane bond, level 1)', options: FAMILIAR_FORMS.map((f) => opt(f, 'Appearance only: a familiar\'s numbers do not depend on its form.')) })
    row({ key: 'abilities', level: 1, label: `Abilities today (${p.abilities.length} of ${n})`, kind: 'multi', count: n, value: p.abilities.length ? list(p.abilities) : null, short: p.abilities.length < n, daily: true, source: `${n} a day: Familiar 2, familiar thesis +1${n > 3 ? ', Enhanced Familiar +2' : ''}`, options: FAMILIAR_ABILITIES.map((a) => opt(a.name, a.fx, { group: a.kind })) })
    if (p.abilities.includes('Skilled')) row({ key: 'skilled', level: 1, label: 'Skilled: skill', kind: 'single', sub: true, value: p.skilled, source: 'Skilled (familiar ability)', options: SKILLS.map((s) => opt(s, `The familiar adds your level plus your casting attribute to ${s}.`)) })
    if (p.abilities.includes('Fast Movement') && familiarSpeeds(p).length > 1) row({ key: 'fastSpeed', level: 1, label: 'Fast Movement: Speed', kind: 'single', sub: true, value: p.fastSpeed, source: 'Fast Movement (familiar ability)', options: familiarSpeeds(p).map((s) => opt(s, `Its ${s} Speed becomes 40 ft.`)) })
    if (p.abilities.includes('Resistance')) row({ key: 'resist', level: 1, label: 'Resistance: types', kind: 'multi', count: 2, sub: true, value: p.resist.length ? list(p.resist) : null, short: p.resist.length < 2, source: 'Resistance (familiar ability)', options: DAMAGE_TYPES.map((d) => opt(d, `Resistance to ${d} equal to half your level.`)) })
  }
  if (id === 'eidolon') {
    const t = EIDOLON_TYPES[p.type]
    row({ key: 'name', level: 1, label: 'Name', kind: 'name', value: p.name })
    row({ key: 'type', level: 1, label: 'Eidolon type', kind: 'single', value: p.type, source: 'Eidolon (Summoner Dedication, level 2; toy)', options: Object.entries(EIDOLON_TYPES).map(([n, x]) => opt(n, `${x.text} Tradition: ${x.tradition}. Attacks: ${x.attack}, ${x.alt}.`)) })
    row({ key: 'preset', level: 1, label: 'Attribute spread', kind: 'single', value: p.preset, source: `${p.type} eidolon`, options: Object.entries(t.presets).map(([n, x]) => opt(n, `Str ${'+' + x.str}, Dex +${x.dex}, Con +${x.con}; armor +${x.ac}.`)) })
    for (const lv of [5, 10, 15, 20]) row({ key: 'boosts:' + lv, level: lv, label: `Level ${lv} attribute boosts`, kind: 'boosts', count: 4, value: p.boosts[lv] ? list(p.boosts[lv]) : null, short: !!p.boosts[lv] && p.boosts[lv].length < 4, source: 'Eidolon advancement: four different attributes' })
    row({ key: 'evolutions', level: 2, label: 'Evolution feats', kind: 'info', value: p.evolutions.length ? list(p.evolutions) : 'None', source: 'Class feats in your plan', text: 'Evolution feats are class feats: you take them in the plan\'s class feat slots, and they show here because they change the eidolon. Toy list: ' + list(EVOLUTION_FEATS) + '.' })
  }
  if (id === 'follower') {
    row({ key: 'name', level: 1, label: 'Name', kind: 'name', value: p.name })
    row({ key: 'type', level: 2, label: 'Follower type', kind: 'single', value: p.type, source: p.unsupported, options: FOLLOWER_TYPES.map((f) => opt(f, 'Toy list. The follower type is outside the content boundary: the editor keeps your answer and exports it, but has no stat block for it.')) })
    row({ key: 'tier', level: 2, label: 'Tier', kind: 'info', value: p.tier, source: 'Captain feats (imported)', text: 'Novice, then Experienced, Veteran and Exceptional through Captain feats. Read from the imported feats.' })
  }
  for (const r of rows) r.status = statusOf(r)
  return rows
}
function statusOf(r) {
  if (r.level > state.level) return 'planned'
  if (r.kind === 'info' || r.kind === 'name') return 'ok'
  if (!r.value || r.short) return 'todo'
  return 'ok'
}
export const petTodos = computed(() => petIds().flatMap((id) => choicesFor(id).filter((r) => r.status === 'todo')))
export const STATUS_ICON = { ok: 'check', todo: 'radio_button_unchecked', planned: 'schedule' }

/** Set one choice: one undo entry, named after the pet and the choice. An option is named as the screens show it. */
export function setChoice(id, key, value) {
  const choice = choicesFor(id).find((r) => r.key === key)
  if (!TOY_KINDS.includes(petKind(id))) {
    const option = choice.kind === 'name' ? value : value === null ? null : choice.options.find((o) => o.name === value).id
    apply({ type: 'pet', pet: id, choice: key, value: option })
    return
  }
  const p = JSON.parse(JSON.stringify(state.pets[id]))
  const label = choice?.label.replace(/ \(.*\)$/, '') || key
  if (key.startsWith('boosts:')) p.boosts[key.slice(7)] = value && value.length ? [...value] : null
  else if (key === 'type' && id === 'eidolon') { p.type = value; if (!EIDOLON_TYPES[value].presets[p.preset]) p.preset = Object.keys(EIDOLON_TYPES[value].presets)[0] }
  else if (key === 'abilities') { p.abilities = [...value]; if (!value.includes('Skilled')) p.skilled = null; if (!value.includes('Fast Movement')) p.fastSpeed = null; if (!value.includes('Resistance')) p.resist = [] }
  else p[key] = Array.isArray(value) ? [...value] : value
  p.imported = false
  apply({ type: 'petRecord', key: id, record: toRecord(id, p), label: `${petName(id)}: ${label} ${Array.isArray(value) ? value.join(', ') || 'cleared' : value || 'cleared'}` })
}
export const openChoice = (id, key) => { state.petChoice = { pet: id, key } }
export { ABILS, FA_BY }
