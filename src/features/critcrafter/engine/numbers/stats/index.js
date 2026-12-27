// Every number on the sheet, by stat key (the keys of the native format). A stat group is a function (ctx) returning
// definitions { key, label, base, selectors, options?, moment?, attribute?, rank?, min? }: `base` are the lines the rules always give,
// `selectors` the names rule elements know it by,
// `also` a stat whose custom and imported amounts count here too,
// `moment` the lines that hold only in some situation, `numbers` and `lookup` what predicates and formulas ask besides the character. To add one: write its file, add it here.
import blasts, { blastsOf } from './blasts.js'
import lightMortar, { mortarOf } from './lightMortar.js'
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
import strikes, { FIST } from './strikes.js'
import { adjusted, modifiersFor } from '../modifiers.js'
import { omit } from '../../omit.js'
import { altered } from '../alter.js'
import { stack, total } from '../stack.js'
import { proficiency } from '../proficiency.js'
import { armorInUse, shieldInUse } from '../../gear/armor.js'
import { runesOn } from '../../gear/runes.js'
import { shareRunes } from '../../gear/sharedRunes.js'
import { blessed } from '../../gear/blessings.js'
import { inForm, innovationItem, isSecondForm } from '../../gear/innovation.js'
import { conditionLines } from '../../conditions/index.js'
import { withCurse } from '../../conditions/curse.js'
import { withItemConditions } from '../../gear/itemRules.js'

const GROUPS = [hitPoints, armorClass, saves, perception, classDc, skills, speed, speeds, statistics, strikes, blasts, lightMortar, bulk, spellcasting]

/** What an alteration may ask about the thing carried: whether it is in use, in how many hands, and for a weapon whether it is a melee one. */
const carried = (g) => [`item:id:${g.uid}`, ...(g.held > 0 || g.worn ? ['item:equipped'] : []), ...(g.held > 0 ? [`item:hands-held:${g.held}`] : []), ...(g.entry.foundry?.type === 'weapon' && !g.entry.system.range ? ['item:melee'] : [])]

/** What the Strikes and the armor are worked out from: the items as altered, then the unarmed attacks entries give and the Elemental Blasts. */
export const gearAt = (build, actor) => {
  const ctx = runeContext(build, actor.level)
  const mine = innovationItem(build.inPlay(actor.level), build.gear)?.uid
  const marked = (g, entry) => (g.uid === mine ? { ...entry, innovation: g.uid } : entry)
  const read = (g) => (g.entry ? { ...g, entry: marked(g, altered(actor, build.book, g.entry, carried(g))) } : g)
  const granted = actor.strikes || new Map()
  const unarmed = [...granted.values(), ...(granted.has(FIST.uid) ? [] : [FIST])].map(read)
  const carriedGear = build.gear.map((g) => (g.entry ? { ...read(g), etched: working(runesOn(g, build.book, ctx)) } : g))
  const mortar = mortarOf(build, actor)
  return [...shareRunes(blessed(build, actor.level, carriedGear), unarmed), ...(actor.naturalArmor ? [actor.naturalArmor] : []), ...blastsOf(actor), ...(mortar ? [mortar] : [])]
}

// Fundamental runes that do nothing add nothing.
const working = (runes) => (runes?.inert ? { ...runes, counts: { potency: 0, striking: 0, resilient: 0, reinforcing: 0 } } : runes)

/** What the runes of an item depend on besides the item: see runesOn. */
export function runeContext(build, level) {
  const has = build.inPlay(level).filter((e) => inForm(e, isSecondForm(build.gear.find((g) => g.forms))))
  let capacity = null
  // Rune Capacity (Guns & Gears): the inventor's weapon or armor innovation.
  if (has.some((e) => e.entry.id === 'classFeature:rune-capacity')) {
    // Rune Capacity is the weapon or armor innovation's (a light mortar is neither).
    const found = innovationItem(has, build.gear)
    capacity = found && found.flag !== 'lightMortarInnovation' ? found.uid : null
  }
  return { abp: !!build.character.variants.abp, level, capacity }
}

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
  const applied = withItemConditions(withCurse(character.table.conditions?.self || [], build.inPlay(actor.level)), build.gear, actor)
  const add = (group) => { for (const def of [group(ctx)].flat()) if (def) out[def.key] = finish(def, actor, character, applied) }
  // Bulk first: over the limit, the character is encumbered, and that changes other numbers (see View.conditions).
  add(bulk)
  if (out.bulk && !character.table.unburdened && Math.floor(out.bulk.value) > out['bulk-encumbered'].value) applied.push({ id: 'encumbered' })
  for (const group of GROUPS) if (group !== bulk) add(group)
  return out
}

function finish({ base, selectors, options = [], numbers = () => null, lookup, moment = [], min = null, also = null, ...def }, actor, character, applied) {
  const { lines: modifiers, situational, extra } = modifiersFor(actor, {
    selectors, lookup, damageType: def.damage?.type,
    options: [...options, ...(def.rank === undefined ? [] : [`proficiency:${['untrained', 'trained', 'expert', 'master', 'legendary'][def.rank]}`])],
    numbers: (t) => (t === 'skill:rank' ? def.rank ?? null : numbers(t)),
  })
  const conditions = conditionLines(applied, selectors, actor.level)
  const stacked = (more, mine = modifiers) => stack(base.filter(Boolean).map((l) => adjusted(actor, l, selectors, options, numbers)), [...mine, ...more.map((l) => (l.cond ? adjusted(actor, l, selectors, options, numbers) : l))])
  const counted = (more, mine) => {
    const lines = stacked(more, mine).map((l) => omit(l, 'modifier', 'slug'))
    // What an Unsupported entry gives, kept as it was imported.
    for (const { value } of Object.values(character.slots)) for (const p of value?.unsupported?.pinned || []) if (p.stat === def.key || (also && p.stat === also)) lines.push({ label: `${value.name}, from import (unverified)`, value: p.amount, type: p.type })
    for (const c of character.modifiers) if (c.stat === def.key || (also && c.stat === also)) lines.push({ label: c.label || 'Custom modifier', value: c.amount, type: 'untyped', custom: true, ...(c.note ? { note: c.note } : {}) })
    const value = total(lines)
    if (min !== null && value < min) lines.push({ label: `Never below ${min}`, value: min - value, type: 'untyped' })
    return lines
  }
  const lines = counted(conditions.lines)
  // What the conditions change the number by, where any touch it.
  // A curse's modifiers are the Cursebound condition's too.
  const uncursed = modifiers.filter((m) => !m.cond)
  const condDelta = conditions.lines.length || uncursed.length < modifiers.length ? { condDelta: total(lines) - total(counted([], uncursed)) } : {}
  // A line that stands in for others is worth what it adds over them, and is left out when that is nothing.
  const net = ({ replaces, ...line }) => {
    if (!replaces) return line
    const gone = stacked(conditions.lines).filter((l) => !l.struck).map((l) => ({ l, by: replaces.filter((a) => a.slug === l.slug).reduce((v, a) => a.change(v), l.value) - l.value })).filter((x) => x.by)
    const value = gone.reduce((sum, x) => sum + x.by, line.value)
    return value > 0 ? { ...line, value, label: gone.length ? `${line.label}, instead of ${gone.map((x) => x.l.label).join(' and ')}` : line.label } : null
  }
  // Its "instead of" line already counts what it takes away from other modifiers.
  const counting = new Set(situational.filter((l) => l.replaces).map((l) => l.entry))
  // The engine's own lines for a moment can be suppressed too (Bulwark under Mighty Bulwark).
  const own = moment.filter(Boolean).flatMap((l) => { const now = adjusted(actor, l, selectors, options, numbers); return l.value && !now.value ? [] : [omit(now, 'slug')] })
  const damage = def.damage && { damage: { ...def.damage, extra: [...def.damage.extra, ...extra] } }
  return { ...def, ...damage, ...condDelta, ...(def.dc ? { dc: 10 + total(lines) } : {}), value: total(lines), lines, situational: [...own, ...situational.filter((l) => !counting.has(l.dependsOn)).map(net).filter(Boolean).map((l) => omit(l, 'modifier', 'slug', 'dependsOn')), ...conditions.situational] }
}
