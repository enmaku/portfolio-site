// What a construct companion comes to: the prototype's row, then its advancement and its modifications (Guns & Gears). It uses
// none of the character's attributes or items.
import { proficiency } from '../../numbers/proficiency.js'
import { SKILLS, capital, skillName } from '../../text/labels.js'
import { GEAR_SKILLS } from './data.js'

const NAMES = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' }
const RAISE = [0, 1, 3, 4]

/** Ranks as 0, 2, 4, 6, 8. */
function ranksOf(tier, { mods, revolutionary, miracle }) {
  const defence = tier >= 3 ? 6 : tier >= 1 ? 4 : 2
  const skills = Object.fromEntries(Object.keys(SKILLS).map((id) => [id, 0]))
  const athletic = tier >= 3 ? 6 : tier >= 2 ? 4 : 2
  skills.acrobatics = skills.athletics = athletic
  for (const id of GEAR_SKILLS) {
    let rank = tier >= 1 ? 2 : 0
    if (mods.has('wonder-gears')) rank = tier >= 1 ? 4 : 2
    // Marvelous Gears: expert, master where already expert; a step more with Revolutionary Innovation.
    if (mods.has('marvelous-gears')) rank = (rank >= 4 ? 6 : 4) + (revolutionary ? 2 : 0)
    skills[id] = rank
  }
  for (const id of miracle) skills[id] = 8
  return { defence, unarmed: tier >= 3 ? 4 : 2, skills }
}

/**
 * @param {{ row: object, level: number, tier: number, mods: Set<string>, launcher: string|null, riders: string[],
 *   revolutionary: boolean, miracle: string[], variants: object }} input `mods`: modification slugs in effect; `miracle`: the skills
 *   Miracle Gears made legendary; `riders`: extra damage every Strike deals.
 */
export function numbers({ row, level, tier, mods, launcher, riders, revolutionary, miracle, variants }) {
  const abilities = { ...row.abilities }
  for (const id of ['str', 'dex', 'con', 'wis']) abilities[id] += RAISE[tier]
  if (mods.has('miracle-gears')) abilities.int += 2
  const ranks = ranksOf(tier, { mods, revolutionary, miracle })
  const ability = (id, value = abilities[id], label = NAMES[id]) => ({ label, value, type: 'ability' })
  const ranked = (rank) => proficiency(rank / 2, level, variants)
  const stats = []
  const add = (id, label, base, selectors, more) => stats.push({ id, label, base, selectors, ...more })
  const againstSpells = mods.has('antimagic-construction') ? [{ label: 'Antimagic Construction: +2 circumstance against spells', value: 0, type: 'untyped', text: true }] : []

  add('hp', 'max HP', [{ label: 'Construct HP', value: row.hp, type: 'base' }, { label: `Construct (6 × level ${level})`, value: 6 * level, type: 'base' },
    { label: `Constitution × level ${level}`, value: abilities.con * level, type: 'ability' },
    mods.has('durable-construction') && { label: 'Durable Construction (level)', value: level, type: 'untyped' }], ['hp'])
  add('ac', 'AC', [{ label: 'Base', value: 10, type: 'base' }, ability('dex'), ...ranked(ranks.unarmed)], ['ac', 'dex-based', 'all'], { situational: againstSpells })
  for (const [id, a] of [['fortitude', 'con'], ['reflex', 'dex'], ['will', 'wis']]) {
    add(`save:${id}`, capital(id), [ability(a), ...ranked(ranks.defence)], [id, 'saving-throw', `${a}-based`, 'all', 'check'], { rank: ranks.defence / 2, attribute: a, situational: againstSpells })
  }
  add('perception', 'Perception', [ability('wis'), ...ranked(ranks.defence)], ['perception', 'wis-based', 'all', 'check'], { rank: ranks.defence / 2, attribute: 'wis' })
  for (const [id, rank] of Object.entries(ranks.skills)) {
    const a = SKILLS[id]
    add(`skill:${id}`, skillName(id), [ability(a), ...ranked(rank)], [id, 'skill-check', `${a}-based`, 'all', 'check'], { rank: rank / 2, attribute: a })
  }

  const attacks = []
  const dice = tier >= 3 ? 3 : tier >= 1 ? 2 : 1
  const bonus = tier >= 3 ? 4 : tier >= 2 ? 2 : 0
  const rider = riders.join(' plus ')
  const attack = (name, traits, a, ranged, faces, type, flat) => {
    const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
    add(`strike:unarmed:${id}`, `${name} Strike`, [ability(a, abilities[a], a === 'dex' && !ranged ? 'Dexterity (finesse)' : NAMES[a]), ...ranked(ranks.unarmed)],
      ['attack', 'attack-roll', 'strike-attack-roll', `${ranged ? 'ranged' : 'melee'}-strike-attack-roll`, 'unarmed-attack-roll', `${a}-based`, 'all', 'check'], { rank: ranks.unarmed / 2, attribute: a })
    add(`strike-damage:unarmed:${id}`, `${name} damage`, [...flat, bonus && { label: tier >= 3 ? 'Paragon' : 'Incredible', value: bonus, type: 'untyped' }].filter(Boolean),
      ['damage', 'strike-damage', ...(!ranged ? ['str-damage'] : [])])
    attacks.push({ name, traits: [...traits, ...(tier >= 2 ? ['magical'] : [])], attack: `strike:unarmed:${id}`, damage: `strike-damage:unarmed:${id}`, dice: { number: dice, faces, type, rider, extra: [] } })
  }
  attack('Fist', [], 'str', false, 8, 'bludgeoning', [ability('str')])
  attack('Spike', ['agile', 'finesse'], abilities.dex > abilities.str ? 'dex' : 'str', false, 6, 'piercing or slashing', [ability('str')])
  if (launcher) {
    const str = abilities.str
    attack('Projectile Launcher', ['propulsive', 'range increment 30 feet'], 'dex', true, 4, launcher, [ability('str', str > 0 ? Math.floor(str / 2) : str, str > 0 ? 'Half Strength (propulsive)' : NAMES.str)])
  }

  const land = mods.has('accelerated-mobility') ? Math.max(row.speeds.land, 40) : row.speeds.land
  const feet = {
    land,
    ...(mods.has('flight-chassis') ? { fly: 25 } : {}),
    ...(mods.has('amphibious-construction') ? { swim: 25 } : {}),
    ...(mods.has('climbing-limbs') ? { climb: Math.floor(land / 2 / 5) * 5 } : {}),
  }
  const speeds = []
  for (const [type, value] of Object.entries(feet)) {
    const id = type === 'land' ? 'speed' : `speed:${type}`
    add(id, type === 'land' ? 'Speed' : `${capital(type)} Speed`, [{ label: row.name, value, type: 'base' }], ['speed', `${type}-speed`, 'all-speeds'], { min: 5 })
    speeds.push({ type, stat: id })
  }

  return {
    stats, attacks, speeds, mods: { ...abilities },
    size: mods.has('increased-size') ? 'Large' : tier >= 1 ? 'Small, Medium or Large' : 'Small or Medium',
    senses: mods.has('sensory-array') ? ['low-light vision', 'darkvision', 'tremorsense (imprecise) 30 feet'] : [],
  }
}
