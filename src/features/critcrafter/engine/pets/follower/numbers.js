// What a follower comes to (Player Core's arithmetic, as the follower rules say: "Followers calculate their modifiers and
// DCs just as you do", with only the item bonuses their statistics list): see data.js.
import { proficiency } from '../../numbers/proficiency.js'
import { SKILLS, capital, skillName } from '../../text/labels.js'
import { ADDED_DAMAGE, TIERS } from './data.js'

const ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha']
const NAMES = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' }

/**
 * @param {object} ctx `lores`: names by lore key; `skill`: the adept's third skill; `types`: its damage types; `ancestry`: an
 *   ancestry entry, or null for a human.
 */
export function numbers({ type, tier, level, variants, ancestry, lores = {}, skill = null, types = [] }) {
  const mods = Object.fromEntries(ABILITIES.map((id, i) => [id, type.attributes[tier][i]]))
  const ability = (id, label = NAMES[id]) => ({ label, value: mods[id], type: 'ability' })
  const ranked = (rank) => proficiency(rank, level, variants)
  const item = (value, label) => value && { label, value, type: 'item' }
  const stats = []
  const add = (id, label, base, selectors, more) => stats.push({ id, label, base, selectors, ...more })
  const stage = `${TIERS[tier]} ${type.name.toLowerCase()}`

  add('hp', 'max HP', [{ label: `${type.name} Hit Points`, value: type.hp, type: 'base' }, { label: `6 × level ${level}`, value: 6 * level, type: 'base' },
    { label: `Constitution × level ${level}`, value: mods.con * level, type: 'ability' }], ['hp'])

  const [armor, cap] = type.armor[tier]
  const dex = Math.min(mods.dex, cap)
  add('ac', 'AC', [{ label: 'Base', value: 10, type: 'base' }, { label: dex < mods.dex ? `Dexterity (capped at ${cap})` : NAMES.dex, value: dex, type: 'ability' },
    ...ranked(1), item(armor, 'Armor from its kit')], ['ac', 'dex-based', 'all'],
  type.shield ? { situational: [{ label: 'Raise a Shield: +2 circumstance', value: 2, type: 'circumstance', text: true }] } : {})

  const saveItem = item(tier >= 3 ? 1 : 0, `Exceptional ${type.name.toLowerCase()}`)
  for (const [id, a] of [['fortitude', 'con'], ['reflex', 'dex'], ['will', 'wis']]) {
    const rank = type.saves[id][tier]
    add(`save:${id}`, capital(id), [ability(a), ...ranked(rank), saveItem], [id, 'saving-throw', `${a}-based`, 'all', 'check'], {
      rank, attribute: a,
      ...(id === 'reflex' && type.shield && tier >= 2 ? { situational: [{ label: 'Bulwark: +3 instead of Dexterity against damaging effects', value: 0, type: 'untyped', text: true }] } : {}),
    })
  }
  const awareness = type.perception[tier]
  add('perception', 'Perception', [ability('wis'), ...ranked(awareness)], ['perception', 'wis-based', 'all', 'check'], { rank: awareness, attribute: 'wis' })

  const ranks = Object.fromEntries(Object.keys(SKILLS).map((id) => [id, 0]))
  for (const [id, byTier] of Object.entries(type.skills)) ranks[id] = byTier[tier]
  for (const lore of type.lores || []) if (lores[lore.key]) ranks[`lore:${lores[lore.key]}`] = lore.ranks[tier]
  if (type.magic) {
    // Nature, Occultism and Religion: its choice from the start; all three from veteran, the chosen one then expert.
    if (tier >= 2) for (const id of ['nature', 'occultism', 'religion']) ranks[id] = 1
    if (skill) ranks[skill] = tier >= 2 ? 2 : 1
  }
  for (const [id, rank] of Object.entries(ranks)) {
    const a = SKILLS[id] || 'int'
    const bonus = type.skillItems[id]?.[tier]
    const selector = id.startsWith('lore:') ? `${id.slice(5).toLowerCase()}-lore` : id
    add(`skill:${id}`, skillName(id), [ability(a), ...ranked(rank), item(bonus, stage)], [selector, 'skill-check', `${a}-based`, 'all', 'check'], { rank, attribute: a })
  }

  const attacks = []
  const weaponRank = tier >= 2 ? 2 : 1
  const toHit = item(tier >= 3 ? 2 : tier >= 2 ? 1 : 0, stage)
  const chosen = types.join(' or ') || 'energy'
  for (const w of type.strikes) {
    const id = w.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
    let a = w.ranged ? 'dex' : 'str'
    if (w.traits.includes('finesse') && mods.dex > mods.str) a = 'dex'
    if (w.blast && mods.int > mods.dex) a = 'int'
    const traits = [...w.traits, ...(tier >= 2 && !w.traits.includes('magical') ? ['magical'] : [])]
    add(`strike:unarmed:${id}`, `${w.name} Strike`, [ability(a, a === 'dex' && !w.ranged ? 'Dexterity (finesse)' : NAMES[a]), ...ranked(weaponRank), toHit],
      ['attack', 'attack-roll', 'strike-attack-roll', `${w.ranged ? 'ranged' : 'melee'}-strike-attack-roll`, `${a}-based`, 'all', 'check'], { rank: weaponRank, attribute: a })
    const half = mods.str > 0 ? Math.floor(mods.str / 2) : mods.str
    const str = w.blast ? null : w.propulsive ? { label: 'Strength (propulsive)', value: half, type: 'ability' } : !w.ranged && ability('str')
    const extra = w.extra(tier)
    add(`strike-damage:unarmed:${id}`, `${w.name} damage`, [str, extra && { label: `${TIERS[tier]}: ${ADDED_DAMAGE}`, value: extra, type: 'untyped' }],
      ['damage', 'strike-damage', ...(str ? ['str-damage'] : [])])
    const energy = w.energy?.(tier)
    attacks.push({
      name: w.name, traits, attack: `strike:unarmed:${id}`, damage: `strike-damage:unarmed:${id}`,
      dice: { number: w.dice(tier), faces: w.die, type: w.type || chosen, rider: w.rider?.(tier) || '', extra: energy ? [{ number: 0, faces: null, bonus: energy, type: chosen }] : [] },
    })
  }
  // Energy Wave deals the blast's damage against an expert DC of its Intelligence.
  if (type.magic && tier >= 3) {
    const blast = attacks.find((x) => x.name === 'Energy blast')
    add('class-dc', 'Energy Wave DC', [{ label: 'Base', value: 10, type: 'base' }, ability('int'), ...ranked(2)], ['class-dc', 'int-based', 'all'], { rank: 2, attribute: 'int' })
    add('strike-damage:unarmed:energy-wave', 'Energy Wave damage', [{ label: `${TIERS[tier]}: ${ADDED_DAMAGE}`, value: type.strikes[1].extra(tier), type: 'untyped' }], ['damage'])
    attacks.push({ name: 'Energy Wave', traits: [], dc: true, save: 'basic Reflex', attack: 'class-dc', damage: 'strike-damage:unarmed:energy-wave', dice: blast.dice })
  }

  const land = ancestry ? ancestry.system.speed : 25
  const paces = [['land', land, ancestry ? ancestry.name : 'Human'],
    ...(ancestry?.system.rules || []).filter((r) => r.key === 'BaseSpeed' && typeof r.value === 'number').map((r) => [r.selector, r.value, ancestry.name])]
  const speeds = paces.map(([pace, feet, from]) => {
    const id = pace === 'land' ? 'speed' : `speed:${pace}`
    add(id, pace === 'land' ? 'Speed' : `${capital(pace)} Speed`, [{ label: from, value: feet, type: 'base' }, type.speed && { ...type.speed, type: 'untyped' }],
      ['speed', `${pace}-speed`, 'all-speeds'], { min: 5 })
    return { type: pace, stat: id }
  })

  const SIZE = { tiny: 'Tiny', sm: 'Small', med: 'Medium', lg: 'Large' }
  const vision = ancestry?.system.vision
  return {
    stats, attacks, speeds, mods,
    size: ancestry ? SIZE[ancestry.system.size] || 'Medium' : 'Medium',
    senses: vision && vision !== 'normal' ? [vision.replace(/-vision$/, ' vision').replace(/^darkvision$/, 'darkvision')] : [],
  }
}
