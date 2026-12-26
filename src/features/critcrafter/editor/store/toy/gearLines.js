// Toy: what armor runes and automatic bonus progression add to the engine's numbers (#673). #735 gives the engine these lines and deletes this.
import { state, shown } from '../state.js'
import { RUNES } from '../../gear/gearData.js'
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
  return key.startsWith('skill:') ? [...lines, ...fromRunes(key, body)] : lines
}

function armorClass(lines, body, abp) {
  const potency = abp ? 0 : body?.runes?.pot || 0
  const out = [...lines]
  if (potency) out.push({ label: `${fundName('armor', 'pot', potency)} rune (${shown(body)})`, v: potency })
  if (abp?.def) out.push({ label: 'Defense potency (automatic bonus progression)', v: abp.def })
  return out
}

function fromRunes(key, body) {
  if (!body) return []
  return activeProps(body, state).filter((x) => x.def?.bonus?.stat === key).map((x) => ({ label: `${x.name} rune (${shown(body)})`, v: x.def.bonus.v }))
    .sort((a, b) => b.v - a.v).slice(0, 1)
}
