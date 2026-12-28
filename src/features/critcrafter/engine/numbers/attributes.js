// Attribute modifiers from the boosts taken up to a level. A boost raises a modifier by 1; from +4 up it takes two
// (Player Core, "Attribute Boosts": a partial boost).
import { ATTRIBUTES, ATTRIBUTE_LABEL } from '../text/labels.js'
import { valueOf } from '../character.js'
import { APEX_SLOT, abpAt } from '../abp.js'
import { boostGroups, taken } from '../build/boostGroups.js'

/** @returns {Record<string, { modifier: number, partial: boolean, from: { label: string, value: number }[] }>} */
export function attributesAt(build, level) {
  const out = Object.fromEntries(ATTRIBUTES.map((k) => [k, { label: ATTRIBUTE_LABEL[k], modifier: 0, partial: false, from: [] }]))
  const slots = build.slots.filter((s) => s.kind === 'boosts' && s.level <= level).sort((a, b) => a.level - b.level)
  const sets = slots.map((s) => ({ slot: s, value: valueOf(build.character, s.id) || {} })).map(({ slot, value }) => ({ groups: boostGroups(build, slot, value), value }))
  for (const { groups } of sets) for (const g of groups) for (const a of g.flaws) { out[a].modifier -= 1; out[a].from.push({ label: `${g.label} flaw`, value: -1 }) }
  for (const { groups, value } of sets) for (const g of groups) {
    for (const a of [...g.fixed, ...taken(g, value, groups)]) {
      const x = out[a]
      if (x.modifier >= 4 && !x.partial) { x.partial = true; x.from.push({ label: `${g.label} (partial boost)`, value: 0 }) } else { x.modifier += 1; x.partial = false; x.from.push({ label: g.label, value: 1 }) }
    }
  }
  const apex = build.character.variants.abp && abpAt(level).apex && out[valueOf(build.character, APEX_SLOT)]
  if (apex) {
    const up = Math.max(1, 4 - apex.modifier)
    apex.modifier += up
    apex.from.push({ label: 'Attribute apex (automatic bonus progression)', value: up })
  }
  return out
}
