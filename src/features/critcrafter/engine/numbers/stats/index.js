// Every number on the sheet, by stat key (the keys of the native format). A stat group is a function (ctx) returning
// definitions { key, label, base, selectors, options?, moment?, attribute?, rank?, min? }: `base` are the lines the rules always give,
// `selectors` the names rule elements know it by,
// `moment` the lines that hold only in some situation, `numbers` and `lookup` what predicates and formulas ask besides the character. To add one: write its file, add it here.
import armorClass from './armorClass.js'
import bulk from './bulk.js'
import classDc from './classDc.js'
import hitPoints from './hitPoints.js'
import perception from './perception.js'
import saves from './saves.js'
import skills from './skills.js'
import speed from './speed.js'
import spellcasting from './spellcasting.js'
import speeds from './speeds.js'
import statistics from './statistics.js'
import strikes from './strikes.js'
import { adjusted, modifiersFor } from '../modifiers.js'
import { omit } from '../../omit.js'
import { altered } from '../alter.js'
import { stack, total } from '../stack.js'
import { proficiency } from '../proficiency.js'
import { armorInUse, shieldInUse } from '../../gear/armor.js'

const GROUPS = [hitPoints, armorClass, saves, perception, classDc, skills, speed, speeds, statistics, strikes, bulk, spellcasting]

/** What the Strikes and the armor are worked out from: the items as altered, then the unarmed attacks entries give. */
export const gearAt = (build, actor) => [...build.gear.map((g) => (g.entry ? { ...g, entry: altered(actor, build.book, g.entry) } : g)), ...[...(actor.strikes?.values() || [])].map((g) => ({ ...g, entry: altered(actor, build.book, g.entry) })), ...(actor.naturalArmor ? [actor.naturalArmor] : [])]

/** @returns {Record<string, Stat>} { key, label, value, lines: [{ label, value, type, struck?, note? }], situational, rank?, attribute? } */
export function statsOf(build, actor, character) {
  const gear = gearAt(build, actor)
  const ctx = {
    build, gear, actor, level: actor.level, armor: armorInUse(gear, actor.attributes), shield: shieldInUse(gear),
    attribute: (key) => ({ slug: key, label: actor.attributes[key].label, value: actor.attributes[key].modifier, type: 'ability' }),
    out: {},
    proficiency: (rank, from) => proficiency(rank, actor.level, character.variants, from),
  }
  const { out } = ctx
  for (const group of GROUPS) for (const def of [group(ctx)].flat()) if (def) out[def.key] = finish(def, actor, character)
  return out
}

function finish({ base, selectors, options = [], numbers = () => null, lookup, moment = [], min = null, ...def }, actor, character) {
  const { lines: modifiers, situational, extra } = modifiersFor(actor, {
    selectors, lookup, damageType: def.damage?.type,
    options: [...options, ...(def.rank === undefined ? [] : [`proficiency:${['untrained', 'trained', 'expert', 'master', 'legendary'][def.rank]}`])],
    numbers: (t) => (t === 'skill:rank' ? def.rank ?? null : numbers(t)),
  })
  const lines = stack(base.filter(Boolean).map((l) => adjusted(actor, l, selectors, options, numbers)), modifiers).map((l) => omit(l, 'modifier', 'slug'))
  for (const c of character.modifiers) if (c.stat === def.key) lines.push({ label: c.label || 'Custom modifier', value: c.amount, type: 'untyped', custom: true, ...(c.note ? { note: c.note } : {}) })
  const value = total(lines)
  if (min !== null && value < min) lines.push({ label: `Never below ${min}`, value: min - value, type: 'untyped' })
  const damage = def.damage && { damage: { ...def.damage, extra: [...def.damage.extra, ...extra] } }
  return { ...def, ...damage, ...(def.dc ? { dc: 10 + total(lines) } : {}), value: total(lines), lines, situational: [...moment.filter(Boolean), ...situational.map((l) => omit(l, 'modifier'))] }
}
