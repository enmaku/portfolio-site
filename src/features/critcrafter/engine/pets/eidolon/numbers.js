// An eidolon's numbers: its type's attributes and its own proficiencies (the Summoner's) or the character's (the Dedication),
// with what the character's gear and automatic bonus progression share with it (Impossible Magic pp. 63, 69-70).
import { abpAt, abpLine, skillPotency } from '../../abp.js'
import { proficiency } from '../../numbers/proficiency.js'
import { gearAt, runeContext } from '../../numbers/stats/index.js'
import { armorInUse } from '../../gear/armor.js'
import { activeRunes, fundamentalName, runesOn, usageProblem } from '../../gear/runes.js'
import { capital, skillName, skillAttribute } from '../../text/labels.js'
import { BOOST_LEVELS, GREATER_SPECIALIZATION, RANKS, SPECIALIZATION } from './data.js'

const NAMES = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' }
export const ATTRIBUTES = Object.keys(NAMES)

export const heldBy = (build, level) => (id) => build.entries.some((e) => e.entry.id === id && e.level <= level)

/**
 * The attributes at a level. A boost raises a modifier of +4 or more only every second time (Player Core, "Attribute Boosts"),
 * so it is counted on the score. `preset`: the row's attribute spread.
 */
export function attributesOf({ preset, level, boosts, transcendence, dedication }) {
  const score = Object.fromEntries(ATTRIBUTES.map((a) => {
    // Summoner Dedication: the key attribute is +3 until 5th level.
    const mod = dedication && level < 5 && a === preset.key ? Math.min(preset[a], 3) : preset[a]
    return [a, 10 + 2 * mod]
  }))
  for (const at of BOOST_LEVELS) if (at <= level) for (const a of boosts?.[at] || []) if (a in score) score[a] += score[a] >= 18 ? 1 : 2
  return Object.fromEntries(ATTRIBUTES.map((a) => [a, Math.floor((score[a] - 10) / 2) + (transcendence === a ? 1 : 0)]))
}

/** Ranks as 0 to 4. */
function ranksOf({ build, level, actor, master, dedication }) {
  const has = heldBy(build, level)
  if (!dedication) {
    return Object.fromEntries(Object.entries(RANKS).map(([id, [start, ...raises]]) => [id, Math.max(start, ...raises.filter(([, feature]) => has(feature)).map(([rank]) => rank))]))
  }
  const expert = has('feat:expert-combat-eidolon')
  return {
    fortitude: master['save:fortitude'].rank, reflex: master['save:reflex'].rank, will: master['save:will'].rank, perception: master.perception.rank,
    unarmed: expert ? 2 : 1, unarmored: expert && actor.data.system.proficiencies.defenses.unarmored.rank >= 2 ? 2 : 1,
  }
}

/** Extra damage for proficiency with its attacks. */
function specialization(build, level, rank, dedication) {
  const has = heldBy(build, level)
  if (!dedication && has('classFeature:greater-eidolon-specialization')) return { label: 'Greater Eidolon Specialization', value: GREATER_SPECIALIZATION[rank] || 0 }
  const own = dedication ? has('feat:expert-combat-eidolon') && has('classFeature:weapon-specialization') : has('classFeature:eidolon-weapon-specialization')
  return own ? { label: dedication ? 'Weapon specialization (Expert Combat Eidolon)' : 'Eidolon Weapon Specialization', value: SPECIALIZATION[rank] || 0 } : null
}

/**
 * The item whose runes the eidolon's Strikes share: invested handwraps of mighty blows, else an invested weapon in hand
 * ("Gear and Your Eidolon", p. 63).
 */
function runeSource(gear) {
  const wraps = gear.find((g) => g.id?.startsWith('equipment:handwraps-of-mighty-blows') && g.invested && g.carried)
  if (!wraps) return gear.find((g) => g.kind === 'weapon' && !g.granted && g.held > 0 && g.invested) || null
  const own = wraps.entry.system.runes || {}
  const stored = wraps.runes || {}
  return { ...wraps, kind: 'weapon', runes: { ...stored, potency: Math.max(stored.potency || 0, own.potency || 0), striking: Math.max(stored.striking || 0, own.striking || 0) } }
}

/** The character's item and potency bonuses to a number that come from what they have invested, or from their armor's runes. */
function shared(stat, invested) {
  return (stat?.lines || []).filter((l) => !l.struck && l.value > 0 && (l.type === 'item' || l.type === 'potency') && (invested.has(l.entry) || / rune \(/.test(l.label)) && !/potency rune|resilient/i.test(l.label))
    .map(({ label, value, type }) => ({ label, value, type }))
}

/**
 * @param {{ build, level, master: object, row: object, preset: object, attributes: object, dedication: boolean, senses: Set<string>,
 *   speeds: Record<string, number>, attacks: object[] }} input `attacks`: { role, name, traits, faces, type, ranged }
 */
export function numbers({ build, level, master, attributes, preset, dedication, speeds: feet, attacks: list, vigilant, spellRepelling }) {
  const actor = build.at(level)
  const { variants } = build.character
  const gear = gearAt(build, actor)
  const ranks = ranksOf({ build, level, actor, master, dedication })
  const abp = actor.abp ? abpAt(level) : null
  const potencies = abp ? skillPotency(build.character, level) : {}
  const invested = new Set(build.gear.filter((g) => g.invested).map((g) => g.id))
  const armor = armorInUse(gear, actor.attributes)
  const ability = (id, value = attributes[id], label = NAMES[id]) => ({ label, value, type: 'ability' })
  const ranked = (rank) => proficiency(rank, level, variants)
  const stats = []
  const add = (id, label, base, selectors, more) => stats.push({ id, label, base: base.filter(Boolean), selectors, ...more })
  const againstMagic = spellRepelling ? [{ label: 'Spell-Repelling Form: +1 status against magic', value: 1, type: 'status' }] : []

  const dex = ability('dex')
  add('ac', 'AC', [{ label: 'Base', value: 10, type: 'base' },
    dex.value > preset.dexCap ? { ...dex, value: preset.dexCap, label: `Dexterity (capped at +${preset.dexCap})` } : dex,
    ...ranked(ranks.unarmored), { label: `Eidolon's own defences (${preset.name})`, value: preset.acItem, type: 'item' },
    abp ? abpLine('Defense', abp.defense) : armor?.potency && { label: `+${armor.potency} armor potency rune (${armor.name})`, value: armor.potency, type: 'potency' },
    ...shared(master.ac, invested)], ['ac', 'dex-based', 'all'], { rank: ranks.unarmored, attribute: 'dex' })
  for (const [id, a] of [['fortitude', 'con'], ['reflex', 'dex'], ['will', 'wis']]) {
    const resilient = abp ? abpLine('Saving throw', abp.save) : armor?.resilient && { label: `${fundamentalName(build.book, 'armor', 'resilient', armor.resilient)} rune (${armor.name})`, value: armor.resilient, type: 'item' }
    add(`save:${id}`, capital(id), [ability(a), ...ranked(ranks[id]), resilient, ...shared(master[`save:${id}`], invested)],
      [id, 'saving-throw', `${a}-based`, 'all', 'check'], { rank: ranks[id], attribute: a, situational: againstMagic })
  }
  add('perception', 'Perception', [ability('wis'), ...ranked(ranks.perception), abp && abpLine('Perception', abp.perception),
    vigilant && { label: 'Ever-Vigilant Senses', value: 2, type: 'circumstance' }, ...shared(master.perception, invested)],
  ['perception', 'wis-based', 'all', 'check'], { rank: ranks.perception, attribute: 'wis' })
  // Its skill proficiencies are the character's (p. 69); its attributes are its own.
  // Dual Studies' two skills are not shared: the eidolon has its own training in one, and none from the one that is yours.
  const studies = build.entries.find((e) => e.entry.id === 'feat:dual-studies' && e.level <= level)?.selected
  const studied = level >= 7 ? 2 : 1
  for (const [key, mine] of Object.entries(master)) {
    if (!key.startsWith('skill:')) continue
    const id = key.slice(6)
    let own = mine
    if (studies?.dualStudiesEidolon === id) own = { ...mine, rank: Math.max(mine.rank, studied) }
    else if (studies?.dualStudiesYours === id && mine.rank <= studied) own = { ...mine, rank: 0 }
    const a = own.attribute || skillAttribute(id)
    add(key, skillName(id), [ability(a), ...ranked(own.rank), abpLine('Skill', potencies[id]), ...shared(own, invested)],
      [id, 'skill-check', `${a}-based`, 'all', 'check'], { rank: own.rank, attribute: a })
  }

  const source = runeSource(gear)
  const runes = source && runesOn(source, build.book, runeContext(build, level))
  const potency = (abp ? abp.attack : runes?.counts.potency) || 0
  const striking = (abp ? abp.dice - 1 : runes?.counts.striking) || 0
  const extraDamage = specialization(build, level, ranks.unarmed, dedication)
  const attacks = list.map(({ role, name, traits, faces, type, ranged }) => {
    const a = ranged || (traits.includes('finesse') && attributes.dex >= attributes.str) ? 'dex' : 'str'
    const id = `unarmed:${role}`
    add(`strike:${id}`, `${name} Strike`, [ability(a, attributes[a], a === 'dex' && !ranged ? 'Dexterity (finesse)' : NAMES[a]), ...ranked(ranks.unarmed),
      abp ? abpLine('Attack', potency) : potency && { label: `${fundamentalName(build.book, 'weapon', 'potency', potency)} rune (${source.name})`, value: potency, type: 'item' }],
    ['attack', 'attack-roll', 'strike-attack-roll', `${ranged ? 'ranged' : 'melee'}-strike-attack-roll`, 'unarmed-attack-roll', `${a}-based`, 'all', 'check'], { rank: ranks.unarmed, attribute: a })
    const str = attributes.str
    add(`strike-damage:${id}`, `${name} damage`, [
      ranged && str > 0 ? ability('str', Math.floor(str / 2), 'Half Strength (propulsive)') : ability('str'),
      extraDamage?.value && { ...extraDamage, type: 'untyped' },
    ], ['damage', 'strike-damage', ...(ranged ? [] : ['str-damage'])])
    // A rune restricted to some weapons does nothing on an attack it doesn't fit.
    const fits = { system: { damage: { damageType: type }, category: 'unarmed', range: ranged ? 30 : null, traits: { value: [] } } }
    const extra = activeRunes(runes).filter((r) => r.damage && !(r.entry && usageProblem(fits, r.entry)))
      .map((r) => ({ ...r.damage, bonus: 0, from: `${r.name} rune` }))
    return { name, traits, attack: `strike:${id}`, damage: `strike-damage:${id}`, dice: { number: 1 + striking, faces, type, rider: '', extra } }
  })

  const speeds = []
  for (const [type, value] of Object.entries(feet)) {
    const id = type === 'land' ? 'speed' : `speed:${type}`
    add(id, type === 'land' ? 'Speed' : `${capital(type)} Speed`, [{ label: 'Eidolon', value, type: 'base' }], ['speed', `${type}-speed`, 'all-speeds'], { min: 5 })
    speeds.push({ type, stat: id })
  }
  return { stats, attacks, speeds }
}
