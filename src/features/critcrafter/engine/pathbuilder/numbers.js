// What Pathbuilder's own sheet says, by stat key, worked from the export as Pathbuilder does (rules it applies, plus what was
// typed in), and why the editor's number may differ from it. The export isn't kept: only these go into the import report.
import { loreId, SKILLS, skillName } from '../text/labels.js'
import { hasAbp } from './variants.js'

const ATTRIBUTE = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' }
const RANKS = ['Untrained', 'Trained', 'Expert', 'Master', 'Legendary']
const SAVES = { fortitude: 'con', reflex: 'dex', will: 'wis' }
const signed = (n) => (n >= 0 ? `+${n}` : `${n}`)
const num = (v) => Number(v) || 0

export const modifierOf = (build, a) => Math.floor((num(build.abilities?.[a] ?? 10) - 10) / 2)
/** Proficiency with level, as Pathbuilder adds it: nothing when untrained. */
export const proficient = (build, rank, pwl) => (num(rank) ? num(rank) + (pwl ? 0 : num(build.level) || 1) : 0)

/** @returns {Record<string, { value: number, rank?: number, attribute?: string, modifier?: number, bonuses: string[] }>} */
export function pathbuilderNumbers(build, { pwl = false } = {}) {
  const prof = build.proficiencies || {}
  const attributes = build.attributes || {}
  const level = num(build.level) || 1
  const out = {}
  // The bonuses typed into Pathbuilder, or worked out by it: { "Fortitude": { "Item Bonus": 1 } }.
  const typed = (label) => Object.entries(build.mods?.[label] || {}).filter(([, v]) => Number.isInteger(v) && v).map(([type, v]) => ({ type, value: v, text: `Pathbuilder adds a ${signed(v)} ${type.toLowerCase()}` }))
  const worn = (build.armor || []).find((a) => a.worn && a.prof !== 'shield')
  // Under automatic bonus progression the save's bonus is the rule's own, not a resilient rune (#991): the export still
  // lists the worn armor's rune, and it counts for nothing there.
  const resilient = hasAbp(build) ? 0 : /major/i.test(worn?.res) ? 3 : /greater/i.test(worn?.res) ? 2 : /resilient/i.test(worn?.res) ? 1 : 0

  // A save's item bonus (the resilient rune, listed in `mods` too or not) and its automatic potency bonus don't stack
  // (GM Core p. 83): only the highest counts, and of equals the one listed in `mods`.
  const saveBonuses = (label) => {
    const all = [...typed(label), ...(resilient ? [{ type: 'Item Bonus', value: resilient, text: `Pathbuilder adds +${resilient} for a resilient rune` }] : [])]
    const rival = (b) => (b.type === 'Item Bonus' || b.type === 'Potency Bonus') && b.value > 0
    const best = all.filter(rival).sort((a, b) => b.value - a.value)[0]
    return all.filter((b) => !rival(b) || b === best)
  }

  const ranked = (key, attribute, rank, label, bonuses = typed(label), base = 0) => {
    out[key] = { value: base + modifierOf(build, attribute) + proficient(build, rank, pwl) + bonuses.reduce((n, b) => n + b.value, 0), rank: num(rank), attribute, modifier: modifierOf(build, attribute), bonuses: bonuses.map((b) => b.text) }
  }
  for (const [save, a] of Object.entries(SAVES)) ranked(`save:${save}`, a, prof[save], skillName(save), saveBonuses(skillName(save)))
  ranked('perception', 'wis', prof.perception, 'Perception')
  ranked('class-dc', ATTRIBUTE[build.keyability] ? build.keyability : 'str', prof.classDC, 'Class DC', undefined, 10)
  for (const [skill, a] of Object.entries(SKILLS)) ranked(`skill:${skill}`, a, prof[skill], skillName(skill))
  for (const [name, rank] of build.lores || []) ranked(`skill:${loreId(String(name))}`, 'int', rank, String(name))

  const con = modifierOf(build, 'con')
  const extraHp = num(attributes.bonushp) + num(attributes.bonushpPerLevel) * level
  out.hp = { value: num(attributes.ancestryhp) + (num(attributes.classhp) + con) * level + extraHp, attribute: 'con', modifier: con, bonuses: extraHp ? [`Pathbuilder adds ${extraHp} bonus Hit Points`] : [] }
  const faster = num(attributes.speedBonus)
  out.speed = { value: num(attributes.speed) + faster, bonuses: faster ? [`Pathbuilder adds a ${signed(faster)} foot bonus`] : [] }
  if (Number.isInteger(build.acTotal?.acTotal)) {
    const armor = num(build.acTotal.acItemBonus)
    out.ac = { value: build.acTotal.acTotal, attribute: 'dex', bonuses: [...(armor ? [`Pathbuilder counts ${signed(armor)} from worn armor`] : []), ...typed('AC').map((b) => b.text)] }
  }
  return out
}

/**
 * Why the editor's number isn't Pathbuilder's, where that can be told. `mine`: the editor's rank (0 to 8, as Pathbuilder counts)
 * and its modifier for the fact's attribute. Null when nothing is known.
 */
export function whyDiffers(fact, { rank, modifier } = {}) {
  const why = []
  if (fact.rank !== undefined && rank !== undefined && rank !== fact.rank) why.push(`Pathbuilder has ${RANKS[fact.rank / 2]}, the rules give ${RANKS[rank / 2]}`)
  if (fact.modifier !== undefined && modifier !== undefined && modifier !== fact.modifier) why.push(`Pathbuilder's ${ATTRIBUTE[fact.attribute]} is ${signed(fact.modifier)}, yours is ${signed(modifier)}`)
  why.push(...fact.bonuses)
  return why.join('. ') || null
}
