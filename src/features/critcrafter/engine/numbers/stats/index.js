// Every number on the sheet, by stat key (the keys of the native format). A stat group is a function (ctx) returning
// definitions { key, label, base, selectors, options?, moment?, attribute?, rank?, min? }: `base` are the lines the rules always give,
// `selectors` the names rule elements know it by,
// `moment` the lines that hold only in some situation. To add one: write its file, add it here.
import armorClass from './armorClass.js'
import classDc from './classDc.js'
import hitPoints from './hitPoints.js'
import perception from './perception.js'
import saves from './saves.js'
import skills from './skills.js'
import speed from './speed.js'
import { applies } from '../actor.js'
import { omit } from '../../omit.js'
import { stack, total } from '../stack.js'
import { proficiency } from '../proficiency.js'
import { armorInUse, shieldInUse } from '../../gear/armor.js'

const GROUPS = [hitPoints, armorClass, saves, perception, classDc, skills, speed]

/** @returns {Record<string, Stat>} { key, label, value, lines: [{ label, value, type, struck?, note? }], situational, rank?, attribute? } */
export function statsOf(build, actor, character) {
  const ctx = {
    build, actor, level: actor.level, armor: armorInUse(build.gear, actor.attributes), shield: shieldInUse(build.gear),
    attribute: (key) => ({ label: actor.attributes[key].label, value: actor.attributes[key].modifier, type: 'ability' }),
    proficiency: (rank, from) => proficiency(rank, actor.level, character.variants, from),
  }
  const out = {}
  for (const group of GROUPS) for (const def of [group(ctx)].flat()) if (def) out[def.key] = finish(def, actor, character)
  return out
}

function finish({ base, selectors, options = [], moment = [], min = null, ...def }, actor, character) {
  const modifiers = []
  const situational = moment.filter(Boolean)
  const numbers = (t) => (t === 'skill:rank' ? def.rank ?? null : null)
  const own = [...options, ...(def.rank === undefined ? [] : [`proficiency:${['untrained', 'trained', 'expert', 'master', 'legendary'][def.rank]}`])]
  for (const m of actor.modifiers) {
    if (!m.value || !m.selectors.some((s) => selectors.includes(s))) continue
    const answer = applies(actor, m, own, numbers)
    const line = { label: m.label, value: m.value, type: m.type, entry: m.entry, modifier: true, ...(m.note && m.note !== m.label ? { note: m.note } : {}) }
    if (answer === true) modifiers.push(line)
    else if (answer === null) situational.push(line)
  }
  const lines = stack(base.filter(Boolean), modifiers).map((l) => omit(l, 'modifier'))
  for (const c of character.modifiers) if (c.stat === def.key) lines.push({ label: c.label || 'Custom modifier', value: c.amount, type: 'untyped', custom: true, ...(c.note ? { note: c.note } : {}) })
  const value = total(lines)
  if (min !== null && value < min) lines.push({ label: `Never below ${min}`, value: min - value, type: 'untyped' })
  return { ...def, value: total(lines), lines, situational: situational.map((l) => omit(l, 'modifier')) }
}
