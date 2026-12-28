// What the editor has no rules for is kept by name: in the slot the export had it in when that is free, else beside the plan.
import { withSlot } from '../character.js'
import { matching, nameKey } from './names.js'
import { FEAT_SLOTS } from './read.js'
import { modifierOf, proficient } from './numbers.js'

/** A feat row of the rules by some name. One that isn't is outside the content boundary, or homebrew. */
const known = (book, name) => ['feat', 'classFeature'].some((category) => matching(book, book.list(category), name).length)

/** The slot for one: the one its label names, else an empty feat slot of its kind at its level. Awarded feats have none. */
function slotFor(reading, build, item) {
  const free = (id) => build.bySlot.has(id) && !reading.c.slots[id]
  if (item.slot && free(item.slot)) return item.slot
  const category = item.type === 'Archetype Feat' ? 'class' : FEAT_SLOTS[item.type]
  if (!category) return null
  return build.slots.find((s) => !s.dormant && s.kind === 'feat' && s.category === category && s.level === item.level && !reading.c.slots[s.id])?.id || null
}

/** The numbers an ancestry or class the editor has no rules for gives, as Pathbuilder has them: they count like any other line. */
function pinnedOf(build, kind, pwl) {
  const a = build.attributes || {}
  const line = (stat, amount) => ({ stat, amount: Number(amount) || 0, type: 'untyped' })
  if (kind === 'ancestry') return [line('hp', a.ancestryhp), line('speed', a.speed)].filter((l) => l.amount)
  const prof = build.proficiencies || {}
  const level = Number(build.level) || 1
  return [
    line('hp', (Number(a.classhp) + modifierOf(build, 'con')) * level),
    ...['fortitude', 'reflex', 'will'].map((s) => line(`save:${s}`, proficient(build, prof[s], pwl))),
    line('perception', proficient(build, prof.perception, pwl)),
    line('ac', proficient(build, prof.unarmored, pwl)),
  ].filter((l) => l.amount)
}

function keep(reading, build, at, { name, level, kind, category, option }) {
  let id = at
  for (let n = 1; !id; n++) if (!reading.c.slots[`unsupported:${n}`]) id = `unsupported:${n}`
  const slot = build.bySlot.get(id)
  const pinned = kind === 'ancestry' || (kind === 'class' && !category) ? pinnedOf(reading.build, kind, Boolean(reading.c.variants.proficiencyWithoutLevel)) : []
  const value = { name, unsupported: { kind, ...(category ? { category } : {}), level, ...(option ? { option } : {}), ...(pinned.length ? { pinned } : {}) } }
  reading.c = withSlot(reading.c, id, { level: slot?.level ?? level, kind: slot?.kind ?? (kind === 'feat' ? 'feat' : 'pick'), ...(slot?.category ? { category: slot.category } : {}), value })
}

/** The ancestry and background are stored before the boosts are read: they give the groups the export's boosts go in. */
export function keepOrigin(reading) {
  const { build } = reading.view
  for (const entry of reading.outside.filter((e) => ['ancestry', 'background'].includes(e.slot) && build.bySlot.has(e.slot))) {
    keep(reading, build, entry.slot, entry)
    entry.stored = true
  }
}

/**
 * Store what is outside the rules, and the feats among those no slot took.
 * @returns {{ name: string, level: number, type: string }[]} the feats of the rules left without a slot
 */
export function keepUnsupported(reading) {
  const { build } = reading.view
  for (const entry of reading.outside.filter((e) => !e.stored)) keep(reading, build, entry.slot && build.bySlot.has(entry.slot) && !reading.c.slots[entry.slot] ? entry.slot : null, entry)
  const unplaced = []
  for (const item of reading.items.filter((i) => !i.placed)) {
    // A second class's feats are of the rules, but not of this character's.
    if (!reading.build.dualClass && known(reading.book, item.name)) { unplaced.push({ name: item.name, level: item.level, type: item.type }); continue }
    if (reading.left.some((l) => nameKey(l.name) === nameKey(item.name))) continue
    const row = { name: item.name, level: item.level, kind: 'feat', category: item.type, option: item.choice || undefined }
    keep(reading, build, slotFor(reading, build, item), row)
    reading.outside.push(row)
  }
  return unplaced
}
