// `engine`: every number the screens show, by stat key: { key, label, value, lines, situational, rank, condDelta, … }.
// The engine's stats come first; the toy parts add gear and conditions on top, and the numbers that have no engine stat yet (toy/).
import { computed } from 'vue'
import { state, ABILS } from './state.js'
import { view } from './session.js'
import { rowBuilder, target, line, situational } from './rows.js'
import { withGear } from './toy/gearLines.js'
import { strikes } from './strikes.js'
import { petRows } from './toy/pets.js'
import { resolveActive } from '../conditions/conditions.js'
import { abpAt } from '../gear/gearData.js'
import { resistances } from '../runes/runeRules.js'

const sg = (n) => (n >= 0 ? `+${n}` : `${n}`)
export const fmt = sg
const BASIC_ACTIONS = ['Stride', 'Strike', 'Step', 'Interact', 'Seek', 'Raise a Shield', 'Aid', 'Recall Knowledge']
const ACTIONS = { action: (e) => String(e.system.actions?.value || 1), reaction: () => 'R', free: () => 'F' }
const capital = (s) => s[0].toUpperCase() + s.slice(1)

// What conditions act on: conditions.js knows numbers by kind, attribute and tags.
function targetOf({ key, attribute }) {
  const [group, id] = key.split(':')
  if (key === 'hp') return target('maxhp', null)
  if (group === 'speed') return target('speed', null)
  if (key === 'ac') return target('ac', 'dex')
  if (group === 'class-dc') return target('dc', attribute, 'classdc')
  if (group === 'spell-dc') return target('dc', attribute, 'spell')
  if (group === 'spell-attack') return target('check', attribute, 'spell', 'attack')
  // Not a number conditions act on.
  if (group === 'spell-slots') return target('slots', null)
  if (group === 'save') return target('check', attribute, 'save', id)
  if (group === 'skill') return target('check', attribute, 'skill', id)
  return target('check', attribute, key)
}

/** Of one type only the highest resistance counts, from an entry or from an armor rune. */
function resistancesOf({ defences }, runes) {
  const best = {}
  for (const r of [...defences.resistances.map((x) => ({ type: x.label.toLowerCase(), v: x.value, from: x.from })), ...runes.map((r) => ({ ...r, from: `${r.from} rune` }))]) if (!(best[r.type]?.v >= r.v)) best[r.type] = r
  return Object.values(best)
}
const EMPTY = { weaknesses: [], immunities: [], senses: [], conditional: [], mods: Object.fromEntries(ABILS.map((a) => [a, 0])), rows: [], byKey: {}, skills: [], lores: [], weapons: [], basic: BASIC_ACTIONS, featList: [], L: 1, pets: [], activeBy: {}, resist: [], languages: [], size: '', className: '' }

export const engine = computed(() => {
  if (!view.value) return EMPTY
  const { sheet } = view.value
  const L = sheet.level
  const mods = Object.fromEntries(ABILS.map((a) => [a, sheet.attributes[a.toLowerCase()].modifier]))
  const activeBy = Object.fromEntries(['self', 'companion', 'eidolon', 'familiar'].map((w) => [w, resolveActive(state.conds[w] || [])]))
  const abp = state.abp ? abpAt(L) : null
  const { rows, byKey, add } = rowBuilder(activeBy, L)

  for (const s of Object.values(sheet.stats)) {
    if (/^strike/.test(s.key)) continue // below, attack and damage together
    add(s.key, s.label, withGear(s.key, s.lines.map(line), abp), {
      situational: s.situational.map(situational),
      ...(s.rank === undefined ? {} : { rank: s.rank * 2 }), abil: s.attribute ? capital(s.attribute) : null, from: s.from || null,
    }, targetOf(s))
  }
  const weapons = strikes({ add, byKey, sheet, abp, active: activeBy.self })
  const pets = petRows({ add, byKey, mods, L })

  const skills = rows.filter((r) => r.key.startsWith('skill:'))
  const own = (s) => view.value.book.get(s.ref)
  return {
    mods, rows, byKey, L, activeBy, weapons, pets, basic: BASIC_ACTIONS,
    skills: skills.filter((r) => !r.key.startsWith('skill:lore:')), lores: skills.filter((r) => r.key.startsWith('skill:lore:')),
    featList: state.slots.filter((s) => s.kind === 'feat' && s.level <= L && !s.offBy && s.status !== 'dormant').map((s) => ({ slot: s, name: s.value, cat: s.cat, level: s.level, act: ACTIONS[own(s)?.system.actionType?.value]?.(own(s)) || null })),
    languages: sheet.languages.map((l) => l.name),
    size: { tiny: 'Tiny', sm: 'Small', med: 'Medium', lg: 'Large', huge: 'Huge', grg: 'Gargantuan' }[sheet.size] || '', className: state.slots.find((s) => s.id === 'class')?.value || '',
    resist: resistancesOf(sheet, resistances(state.gear.find((g) => g.kind === 'armor' && g.on), state)),
    weaknesses: sheet.defences.weaknesses, immunities: sheet.defences.immunities,
    senses: sheet.senses.map((s) => `${s.label}${s.range ? ` ${s.range} ft` : ''}`), conditional: sheet.situational.map((s) => `${s.label} (${s.from})`),
  }
})
