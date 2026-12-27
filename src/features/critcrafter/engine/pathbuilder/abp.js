// The picks of Automatic Bonus Progression, which the export doesn't name, worked back from what they do: the apex from an
// ability score the boosts don't give, skill potency from the "Potency Bonus" lines of `mods`. Both are guesses.
import { APEX_SLOT, SKILL_POTENCY, abpAt } from '../abp.js'
import { ATTRIBUTES, ATTRIBUTE_LABEL, SKILLS, loreId, skillName } from '../text/labels.js'
import { modifierOf } from './numbers.js'

const guess = (reading, slot, value) => {
  reading.choose(slot, value)
  reading.marks[slot] = 'guessed'
}

/** The apex: the one attribute the export has higher than the boosts give, by just what an apex adds. After the boosts. */
export function readApex(reading) {
  const view = reading.view
  if (!view.build.bySlot.has(APEX_SLOT) || !abpAt(reading.c.level).apex) return
  const { attributes } = view.sheet
  const theirs = (a) => modifierOf(reading.build, a)
  const higher = ATTRIBUTES.filter((a) => theirs(a) > attributes[a].modifier)
  if (!higher.length) return
  const [a] = higher
  if (higher.length === 1 && theirs(a) === Math.max(4, attributes[a].modifier + 1)) return guess(reading, APEX_SLOT, a)
  reading.left.push({ slot: APEX_SLOT, name: higher.map((k) => ATTRIBUTE_LABEL[k]).join(', '), why: 'higher than the boosts give, and no one attribute apex explains it' })
}

/**
 * Skill potency: the export has each skill's bonus, not the level it came at, so the highest bonus takes the earliest slots.
 * After the skills, which give the Lores.
 */
export function readSkillPotency(reading) {
  if (!reading.c.variants.abp) return
  const mods = reading.build.mods || {}
  const ids = [...Object.keys(SKILLS), ...(reading.build.lores || []).map(([name]) => loreId(String(name)))]
  const label = (id) => (id in SKILLS ? skillName(id) : `Lore: ${id.slice(5)}`)
  const wanted = ids.map((id) => ({ id, to: Number(mods[label(id)]?.['Potency Bonus']) || 0, has: 0 }))
    .filter((w) => w.to > 0).sort((a, b) => b.to - a.to)
  for (const slot of SKILL_POTENCY) {
    if (slot.level > reading.c.level) break
    const next = wanted.find((w) => w.has === slot.to - 1 && w.to >= slot.to)
    if (!next) continue
    guess(reading, slot.id, next.id)
    next.has = slot.to
  }
  for (const w of wanted.filter((w) => w.has < w.to)) reading.left.push({ name: `${skillName(w.id)} potency +${w.to}`, why: 'more than the skill potency slots give at this level' })
}
