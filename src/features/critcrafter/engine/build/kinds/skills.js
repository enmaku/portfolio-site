// Skills to become trained in: a list of skill ids.
import { SKILLS, skillName, isLore } from '../../text/labels.js'
import { loreNamed } from '../lores.js'
import { intelligence, doubled } from '../sources/skills.js'

export function countOf(build, slot) {
  if (slot.source === 'overlap') return slot.count
  if (slot.source === 'intelligence') return intelligence(build, slot.level) - intelligence(build, slot.level - 1)
  const cls = build.entries.find((e) => e.entry.category === 'class')?.entry
  return cls ? cls.system.trainedSkills.additional + intelligence(build, 1) + doubled(build) : 0
}
const already = ({ build, slot }) => build.at(slot.level).already[slot.id] || []
const fits = (slot) => (id) => !slot.loreOnly || isLore(id)
const legal = (ctx) => { const met = already(ctx).map((x) => x.id); return (ctx.value || []).filter((id) => !met.includes(id) && fits(ctx.slot)(id)) }

export default {
  store: (v, { build, slot }) => (v?.length ? [...new Set(v.map((id) => (isLore(id) ? loreNamed(build, slot.level, id) : id)))] : undefined),
  text: ({ value }) => (value || []).map(skillName).join(', '),
  filled(ctx) { const n = countOf(ctx.build, ctx.slot); return n > 0 && legal(ctx).length >= n },
  problems(ctx) {
    const { build, slot, value } = ctx
    const n = countOf(build, slot)
    return [
      ...(value || []).filter((id) => !fits(slot)(id)).map((id) => ({ code: `not-lore:${id}`, ok: false, text: skillName(id), why: 'only a Lore skill can be chosen here' })),
      ...already(ctx).map(({ id, from }) => ({ code: `trained:${id}`, ok: false, text: skillName(id), why: `already trained${from ? ` (${from})` : ''}` })),
      ...(legal(ctx).length > n ? [{ code: 'too-many', ok: false, text: 'Too many skills', why: `${value.length} chosen, ${n} to choose` }] : []),
    ]
  },
  choice({ build, slot, value, without }) {
    const have = without.at(slot.level)
    const cls = build.entries.find((e) => e.entry.category === 'class')?.entry
    const notes = []
    if (slot.source === 'class') {
      const extra = doubled(build)
      if (!cls) return { count: 0, notes: ['Choose a class first.'], options: [] }
      notes.push(`${cls.name}: ${cls.system.trainedSkills.additional} + Intelligence modifier${extra ? ` + ${extra} for a skill you'd get twice` : ''}.`)
    }
    const from = (id) => have.rankFrom[`system.skills.${id}.rank`]
    const got = Object.entries(have.skills).filter(([, r]) => r).map(([id]) => id)
    if (got.length) notes.push(`Already trained: ${got.map((id) => `${skillName(id)}${from(id) ? ` (${from(id)})` : ''}`).join(', ')}.`)
    const ids = [...new Set([...Object.keys(SKILLS), ...got.filter(isLore), ...(value || [])])].filter(fits(slot))
    return { count: countOf(build, slot), notes, lores: build.book.lores.map(skillName), options: ids.map((id) => ({ id, name: skillName(id), rank: have.skills[id] || 0, why: have.skills[id] ? 'Already trained' : '' })) }
  },
}
