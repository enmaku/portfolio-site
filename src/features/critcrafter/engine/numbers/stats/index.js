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
import strikes, { FIST } from './strikes.js'
import { adjusted, modifiersFor } from '../modifiers.js'
import { omit } from '../../omit.js'
import { altered } from '../alter.js'
import { stack, total } from '../stack.js'
import { proficiency } from '../proficiency.js'
import { armorInUse, shieldInUse } from '../../gear/armor.js'
import { runesOn } from '../../gear/runes.js'
import { shareRunes } from '../../gear/sharedRunes.js'
import { conditionLines } from '../../conditions/index.js'
import { withCurse } from '../../conditions/curse.js'

const GROUPS = [hitPoints, armorClass, saves, perception, classDc, skills, speed, speeds, statistics, strikes, bulk, spellcasting]

/** What the Strikes and the armor are worked out from: the items as altered, then the unarmed attacks entries give. */
export const gearAt = (build, actor) => {
  const ctx = runeContext(build, actor.level)
  const read = (g) => (g.entry ? { ...g, entry: altered(actor, build.book, g.entry) } : g)
  const granted = actor.strikes || new Map()
  const unarmed = [...granted.values(), ...(granted.has(FIST.uid) ? [] : [FIST])].map(read)
  return [...shareRunes(build.gear.map((g) => (g.entry ? { ...read(g), etched: working(runesOn(g, build.book, ctx)) } : g)), unarmed), ...(actor.naturalArmor ? [actor.naturalArmor] : [])]
}

const INNOVATIONS = { 'classFeature:weapon-innovation': 'weaponInnovation', 'classFeature:armor-innovation': 'armorInnovation' }

// Fundamental runes that do nothing add nothing.
const working = (runes) => (runes?.inert ? { ...runes, counts: { potency: 0, striking: 0, resilient: 0, reinforcing: 0 } } : runes)

/** What the runes of an item depend on besides the item: see runesOn. */
export function runeContext(build, level) {
  const has = build.inPlay(level)
  let capacity = null
  // Rune Capacity (Guns & Gears): the inventor's weapon or armor innovation, taken to be the item of its kind, the one in use first.
  if (has.some((e) => e.entry.id === 'classFeature:rune-capacity')) {
    const inst = has.find((e) => INNOVATIONS[e.entry.id])
    const id = inst && (inst.selections[INNOVATIONS[inst.entry.id]] ?? inst.selected[INNOVATIONS[inst.entry.id]])
    const mine = build.gear.filter((g) => g.id === id)
    capacity = (mine.find((g) => g.held > 0 || g.worn) || mine[0])?.uid || null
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
  const applied = withCurse(character.table.conditions?.self || [], build.inPlay(actor.level))
  const add = (group) => { for (const def of [group(ctx)].flat()) if (def) out[def.key] = finish(def, actor, character, applied) }
  // Bulk first: over the limit, the character is encumbered, and that changes other numbers (see View.conditions).
  add(bulk)
  if (out.bulk && !character.table.unburdened && Math.floor(out.bulk.value) > out['bulk-encumbered'].value) applied.push({ id: 'encumbered' })
  for (const group of GROUPS) if (group !== bulk) add(group)
  return out
}

function finish({ base, selectors, options = [], numbers = () => null, lookup, moment = [], min = null, ...def }, actor, character, applied) {
  const { lines: modifiers, situational, extra } = modifiersFor(actor, {
    selectors, lookup, damageType: def.damage?.type,
    options: [...options, ...(def.rank === undefined ? [] : [`proficiency:${['untrained', 'trained', 'expert', 'master', 'legendary'][def.rank]}`])],
    numbers: (t) => (t === 'skill:rank' ? def.rank ?? null : numbers(t)),
  })
  const conditions = conditionLines(applied, selectors, actor.level)
  const counted = (more, mine = modifiers) => {
    const lines = stack(base.filter(Boolean).map((l) => adjusted(actor, l, selectors, options, numbers)), [...mine, ...more]).map((l) => omit(l, 'modifier', 'slug'))
    for (const c of character.modifiers) if (c.stat === def.key) lines.push({ label: c.label || 'Custom modifier', value: c.amount, type: 'untyped', custom: true, ...(c.note ? { note: c.note } : {}) })
    const value = total(lines)
    if (min !== null && value < min) lines.push({ label: `Never below ${min}`, value: min - value, type: 'untyped' })
    return lines
  }
  const lines = counted(conditions.lines)
  // What the conditions change the number by, where any touch it.
  const uncursed = modifiers.filter((m) => !m.cond)
  const condDelta = conditions.lines.length || uncursed.length < modifiers.length ? { condDelta: total(lines) - total(counted([], uncursed)) } : {}
  const damage = def.damage && { damage: { ...def.damage, extra: [...def.damage.extra, ...extra] } }
  return { ...def, ...damage, ...condDelta, ...(def.dc ? { dc: 10 + total(lines) } : {}), value: total(lines), lines, situational: [...moment.filter(Boolean), ...situational.map((l) => omit(l, 'modifier')), ...conditions.situational] }
}
