// Toy: what the toy gear and automatic bonus progression add to the engine's numbers (#668, #673): worn armor and a raised shield on AC,
// resilient runes on saves, invested items on skills. The gear tickets give the engine these lines and delete this.
import { state, shown } from '../state.js'
import { ITEM, RUNES } from '../../gear/gearData.js'
import { activeProps, fundName } from '../../runes/runeRules.js'

/** The engine's lines of one stat with the gear's worked in. `lines` are { label, v, type, … }. */
export function withGear(key, lines, abp) {
  const body = state.gear.find((g) => g.kind === 'armor' && g.on)
  if (key === 'ac') return armorClass(lines, body, abp)
  if (key.startsWith('save:')) {
    if (abp) return abp.save ? [...lines, { label: 'Saving throw potency (automatic bonus progression)', v: abp.save }] : lines
    const rune = RUNES.armor.str[body?.runes?.str]
    return body?.runes?.str ? [...lines, { label: `${rune.name} rune (${shown(body)})`, v: rune.save }] : lines
  }
  if (key === 'perception') return abp?.perc ? [...lines, { label: 'Perception potency (automatic bonus progression)', v: abp.perc }] : lines
  return key.startsWith('skill:') ? [...lines, ...bestItem(key, body)] : lines
}

function armorClass(lines, body, abp) {
  const worn = body?.ac ? body : null
  const cap = ITEM[body?.id]?.armor?.dexCap ?? 99
  const out = lines.map((l) => {
    if (l.type === 'ability' && l.v > cap) return { ...l, label: `${l.label} (capped at ${cap})`, v: cap }
    if (worn && !worn.trained && ['proficiency', 'level'].includes(l.type)) return { ...l, struck: true, note: `untrained in ${shown(worn)}` }
    return l
  })
  const potency = abp ? 0 : body?.runes?.pot || 0
  if (worn) out.push({ label: `${shown(worn)} item bonus`, v: worn.ac })
  if (potency) out.push({ label: `${fundName('armor', 'pot', potency)} rune (${shown(body)})`, v: potency })
  if (abp?.def) out.push({ label: 'Defense potency (automatic bonus progression)', v: abp.def })
  const shield = state.gear.find((g) => g.kind === 'shield' && g.on && g.raised)
  if (shield) out.push({ label: `${shown(shield)} raised`, v: shield.ac })
  return out
}

function bestItem(key, body) {
  const found = []
  for (const g of state.gear) {
    const b = ITEM[g.id]?.bonus
    if (b?.stat === key && g.invested) found.push({ label: `${shown(g)} (invested)`, v: b.v })
    if (g === body) for (const x of activeProps(g, state)) if (x.def?.bonus?.stat === key) found.push({ label: `${x.name} rune (${shown(g)})`, v: x.def.bonus.v })
  }
  return found.sort((a, b) => b.v - a.v).slice(0, 1)
}
