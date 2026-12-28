// `engine`: every number the screens show, by stat key: { key, label, value, lines, situational, rank, condDelta, … }.
// The engine's stats come first; the toy parts add gear and conditions on top, and the numbers that have no engine stat yet (toy/).
import { computed } from 'vue'
import { state, ABILS, petName } from './state.js'
import { view } from './session.js'
import { rowBuilder, line, situational } from './rows.js'
import { strikes } from './strikes.js'
import { petRows } from './petRows.js'

const sg = (n) => (n >= 0 ? `+${n}` : `${n}`)
export const fmt = sg
/** A row's total as the sheet writes it: bonuses signed, flat numbers bare (AC, DCs), a Speed in feet (#873). */
export const totalText = (row) => `${row.flat ? row.value : fmt(row.value)}${row.unit ? ` ${row.unit}` : ''}`
const BASIC_ACTIONS = ['Stride', 'Strike', 'Step', 'Interact', 'Seek', 'Raise a Shield', 'Aid', 'Recall Knowledge']
const ACTIONS = { action: (e) => String(e.system.actions?.value || 1), reaction: () => 'R', free: () => 'F' }
const capital = (s) => s[0].toUpperCase() + s.slice(1)

/** Versatile vials, what can be made a day, how many formulas the class and feats have given, and how many runes can be etched: [{ label, value }]. */
function supplies({ resources, crafting, formulas, repertoire }) {
  const vials = resources['versatile-vials']
  return [
    vials && { label: vials.level ? `Versatile vials (item level ${vials.level})` : 'Versatile vials', value: vials.max },
    ...crafting.filter((c) => c.maxSlots).map((c) => ({ label: `${c.label} items a day`, value: c.maxSlots })),
    formulas && { label: 'Formulas from class and feats', value: formulas },
    repertoire && { label: 'Maximum etched runes', value: repertoire.etched },
  ].filter(Boolean)
}

/** The vitals list under Perception: the class's spell DC and attack, then its class DC and any archetype's, statistic and Speed (#874). Travel speed is in the header. */
function dcsOf(rows) {
  const keys = rows.map((r) => r.key)
  const present = new Set(keys)
  const casters = keys.filter((k) => k.startsWith('spell-dc:class:')).flatMap((k) => [k, k.replace('spell-dc:', 'spell-attack:')])
  return ['perception', 'initiative', ...casters, 'class-dc', ...keys.filter((k) => k !== 'speed:travel' && /^(class-dc|statistic|speed):/.test(k))].filter((k) => present.has(k))
}

const EMPTY = { weaknesses: [], immunities: [], senses: [], conditional: [], mods: Object.fromEntries(ABILS.map((a) => [a, 0])), rows: [], byKey: {}, dcs: [], skills: [], lores: [], weapons: [], basic: BASIC_ACTIONS, featList: [], L: 1, pets: [], resist: [], supplies: [], languages: [], size: '', className: '' }

export const engine = computed(() => {
  if (!view.value) return EMPTY
  const { sheet } = view.value
  const L = sheet.level
  const mods = Object.fromEntries(ABILS.map((a) => [a, sheet.attributes[a.toLowerCase()].modifier]))
  const { rows, byKey, add } = rowBuilder(L)

  for (const s of Object.values(sheet.stats)) {
    // Attack and damage go together: a weapon's below, a pet's with its card.
    if (/^strike|:strike-damage:/.test(s.key)) continue
    const pet = s.key.match(/^pet:([^:]+):/)?.[1]
    add(s.key, pet ? `${petName(pet)} ${s.label}` : s.label, s.lines.map(line), {
      ...(pet ? { editable: true } : {}),
      situational: s.situational.map(situational),
      ...(s.rank === undefined ? {} : { rank: s.rank * 2 }), abil: s.attribute ? capital(s.attribute) : null, from: s.from || null,
      ...(s.condDelta === undefined ? {} : { condDelta: s.condDelta }),
    }, null, pet || 'self')
  }
  const weapons = strikes({ add, byKey, sheet })
  const pets = petRows({ byKey })

  const skills = rows.filter((r) => r.key.startsWith('skill:'))
  const own = (s) => view.value.book.get(s.ref)
  return {
    mods, rows, byKey, dcs: dcsOf(rows), L, weapons, pets, basic: BASIC_ACTIONS,
    skills: skills.filter((r) => !r.key.startsWith('skill:lore:')), lores: skills.filter((r) => r.key.startsWith('skill:lore:')),
    featList: state.slots.filter((s) => s.kind === 'feat' && s.level <= L && !s.offBy && s.status !== 'dormant').map((s) => ({ slot: s, name: s.value, cat: s.cat, level: s.level, act: ACTIONS[own(s)?.system.actionType?.value]?.(own(s)) || null })),
    languages: sheet.languages.map((l) => l.name),
    size: { tiny: 'Tiny', sm: 'Small', med: 'Medium', lg: 'Large', huge: 'Huge', grg: 'Gargantuan' }[sheet.size] || '', className: state.slots.find((s) => s.id === 'class')?.value || '',
    resist: sheet.defences.resistances.map((x) => ({ type: x.label.toLowerCase(), v: x.value, from: x.from })),
    supplies: supplies(sheet),
    weaknesses: sheet.defences.weaknesses, immunities: sheet.defences.immunities,
    senses: sheet.senses.map((s) => `${s.label}${s.range ? ` ${s.range} ft` : ''}`), conditional: sheet.situational.map((s) => `${s.label} (${s.from})`),
  }
})
