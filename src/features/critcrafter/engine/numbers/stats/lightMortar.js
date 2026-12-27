// The light mortar's Launch (Battlecry! pg. 64): a save against the inventor's class DC rather than an attack roll. Its
// damage gets Overdrive and Offensive Boost "as if they were Strikes", so its damage selectors include `strike-damage`.
import { LIGHT_MORTAR, MORTAR_UID, lightMortarOf } from '../../gear/lightMortar.js'
import { damageRules } from '../damageRules.js'

/** The light mortar as a row of the Strikes list, like a granted unarmed attack: not an item the character carries. */
export function mortarOf(build, actor) {
  const m = lightMortarOf(build, actor)
  if (!m) return null
  return {
    uid: MORTAR_UID, kind: 'mortar', carried: true, held: 0, grip: 1, name: m.name, nickname: '', granted: LIGHT_MORTAR, situational: false,
    entry: {
      id: 'equipment:light-mortar', name: m.name, category: 'equipment', foundry: { type: 'weapon' },
      system: { name: m.name, range: m.range, damage: { dice: m.damage.number, die: `d${m.damage.faces}`, damageType: m.damage.type }, traits: { value: m.traits } },
    },
  }
}

export default function lightMortar({ build, actor, attribute, proficiency }) {
  const m = lightMortarOf(build, actor)
  if (!m) return []
  const rank = actor.data.system.proficiencies.classDCs.inventor?.rank ?? 1
  const from = actor.rankFrom['system.proficiencies.classDCs.inventor.rank']
  const options = ['light-mortar', `item:id:${MORTAR_UID}`, `item:damage:type:${m.damage.type}`, ...m.traits.map((t) => `item:trait:${t}`)]
  const lookup = (path) => actor.lookup(path)
  const numbers = () => null
  const attack = {
    key: `strike:${MORTAR_UID}`, label: 'Light Mortar Launch', rank, attribute: 'int', map: [-5, -10], save: 'basic Reflex',
    selectors: ['light-mortar', 'light-mortar-launch', 'light-mortar-launch-dc', 'class-dc', 'class', 'inventor', 'int-based', 'all'],
    options, lookup, numbers,
    base: [{ label: 'Base', value: 10, type: 'base' }, attribute('int'), ...proficiency(rank, from)],
    moment: [
      { label: 'Multiple attack penalty (second attack this turn)', value: -5, type: 'untyped' },
      { label: 'Multiple attack penalty (third or later this turn)', value: -10, type: 'untyped' },
      { label: `Range increment (beyond ${m.range} feet, -2 per increment)`, value: -2, type: 'untyped' },
    ],
  }
  const selectors = ['damage', 'strike-damage', 'light-mortar', 'light-mortar-launch', 'light-mortar-launch-damage', 'light-mortar-damage']
  const w = { dice: m.damage.number, faces: m.damage.faces, type: m.damage.type, options, numbers, lookup }
  const ruled = damageRules(actor, w, selectors)
  const damage = {
    key: `strike-damage:${MORTAR_UID}`, label: 'Light Mortar Launch damage', selectors, options, lookup, numbers, base: [],
    damage: { number: ruled.number, faces: ruled.faces, type: ruled.type, extra: ruled.extra }, moment: ruled.situational,
  }
  return [attack, damage]
}
