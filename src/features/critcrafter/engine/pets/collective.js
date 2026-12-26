// What a swarm and an undead horde share: each uses its character's defenses and Hit Points, so damage to it goes to the
// character, after its resistance to physical damage and weakness to area and splash damage, both equal to the level.
import { outsideFeats } from './archetype.js'

export const grantedBy = (dedication) => (build) => outsideFeats(build).filter((f) => f.slug === dedication).slice(0, 1)
  .map((f) => ({ level: f.level, entry: f.entry, home: f.home }))

/** Conditions neither can have (grappled is the grabbed condition). */
export const COLLECTIVE_IMMUNE = ['grabbed', 'prone', 'restrained']

export const damageRules = (level) => ({
  resist: [{ key: 'physical', label: 'physical', value: level }],
  weak: [{ key: 'area', label: 'area or splash', value: level }],
})

export const defenceText = (level, immunities = '') => ['Defences', `Resistance ${level} to physical damage, weakness ${level} to area and splash damage; both are worked out when you apply damage here. It can’t be grabbed, prone or restrained${immunities}. Damage to it is dealt to you; from an ability that includes both of you, take only the greater amount, once.`]

/** The character's own lines of a number, without what its conditions do: the collective has a condition strip of its own. */
const theirs = (stat) => stat.lines.filter((l) => !l.cond && !l.struck).map(({ label, value, type, custom, note }) => ({ label, value, type, ...(custom ? { custom, note } : {}) }))

export function defences(master) {
  const own = master()
  return [['ac', 'AC', ['ac', 'dex-based', 'all'], 'dex'], ['save:fortitude', 'Fortitude', ['fortitude', 'saving-throw', 'con-based', 'all', 'check'], 'con'],
    ['save:reflex', 'Reflex', ['reflex', 'saving-throw', 'dex-based', 'all', 'check'], 'dex'], ['save:will', 'Will', ['will', 'saving-throw', 'wis-based', 'all', 'check'], 'wis']]
    .map(([id, label, selectors, attribute]) => ({ id, label, selectors, attribute, base: theirs(own[id]) }))
}

/** The highest of the character's DCs whose stat key `pick` takes, as the collective's DC, or null without one. */
export function dcOf(master, label, pick) {
  const best = Object.values(master()).filter((s) => pick.test(s.key)).sort((a, b) => b.value - a.value)[0]
  if (!best) return null
  const kind = best.key.startsWith('spell-dc') ? 'spell-dc' : 'class-dc'
  return { id: 'class-dc', label, selectors: [kind, `${best.attribute}-based`, 'all'], attribute: best.attribute, base: theirs(best) }
}

/** An action that hurts with a save: its damage dice as a stat of its own, against the collective's DC. */
export function assault(name, id, { number, faces, type, save, rider = '', traits = [] }) {
  return {
    def: { id: `strike-damage:unarmed:${id}`, label: `${name} damage`, selectors: ['damage'], base: [] },
    attack: { name, traits, dc: true, save, attack: 'class-dc', damage: `strike-damage:unarmed:${id}`, dice: { number, faces, type, rider, extra: [] } },
  }
}

export function speedDefs(list) {
  return {
    stats: list.map(([type, lines]) => ({ id: type === 'land' ? 'speed' : `speed:${type}`, label: type === 'land' ? 'Speed' : `${type[0].toUpperCase()}${type.slice(1)} Speed`, base: lines.map(([label, value], i) => ({ label, value, type: i ? 'untyped' : 'base' })), selectors: ['speed', `${type}-speed`, 'all-speeds'], min: 5 })),
    speeds: list.map(([type]) => ({ type, stat: type === 'land' ? 'speed' : `speed:${type}` })),
  }
}
