// The kineticist's Elemental Blast (Rage of Elements, "Elemental Blast"): a melee and a ranged attack with each kinetic element,
// rolled as an impulse attack. It isn't a Strike, so what adds to Strikes doesn't add to it. The element's die, damage types and
// range are in `flags.system.kineticist.elementalBlast`, which the gates fill (and Versatile Blasts adds to).
import { damageRules } from '../damageRules.js'
import { modifiersFor } from '../modifiers.js'
import { withPenalty } from './strikes.js'
import { words } from '../../text/labels.js'

const SIDES = ['melee', 'ranged']

/** The blasts as rows of the Strikes list: items the character doesn't own, like the unarmed attacks entries give. */
export function blastsOf(actor) {
  const elements = actor.data.flags.system.kineticist?.elementalBlast || {}
  return Object.entries(elements).flatMap(([element, blast]) => SIDES.map((side) => ({
    uid: `unarmed:blast-${element}-${side}`, kind: 'blast', carried: true, nickname: '', granted: 'action:elemental-blast', situational: false,
    name: `${words(element)} Elemental Blast (${side === 'melee' ? 'melee' : `ranged, ${blast.range} ft`})`,
    element, side, blast,
    entry: { id: 'action:elemental-blast', system: { range: side === 'melee' ? null : blast.range, traits: { value: ['attack', 'impulse', 'primal', element] } } },
  })))
}

export default function blasts({ gear, actor, attribute, proficiency }) {
  const dc = actor.data.system.proficiencies.classDCs.kineticist
  if (!dc?.rank) return []
  return gear.filter((g) => g.kind === 'blast').flatMap((g) => {
    const { element, side, blast } = g
    const melee = side === 'melee'
    const options = ['self:action:slug:elemental-blast', 'self:action:trait:impulse', `self:action:trait:${element}`,
      'item:trait:attack', 'item:trait:impulse', 'item:trait:kineticist', `item:trait:${element}`, `item:${side}`, ...blast.damageTypes.map((t) => `damage:type:${t}`)]
    const attack = {
      key: `strike:${g.uid}`, label: `${g.name} attack`, rank: dc.rank, attribute: 'con', agile: false, options,
      selectors: ['elemental-blast', 'elemental-blast-attack-roll', 'impulse', 'impulse-attack-roll', 'attack', 'attack-roll', `${side}-attack-roll`, 'con-based', 'all', 'check'],
      base: [attribute('con'), ...proficiency(dc.rank, actor.rankFrom['system.proficiencies.classDCs.kineticist.rank'])], moment: [],
    }
    // What a gate attenuator adds to the attack is added to the persistent damage of a critical blast too.
    const item = () => Math.max(0, ...modifiersFor(actor, { ...attack, numbers: () => null }).lines.filter((l) => l.type === 'item').map((l) => l.value))
    const lookup = (path) => (path === 'blast.flags.system.attackItemBonus' ? item() : actor.lookup(path))
    const type = blast.damageTypes.join(' or ')
    const selectors = ['elemental-blast-damage', 'impulse-damage', 'damage', `${side}-damage`, ...(melee ? ['str-damage'] : [])]
    const w = { dice: 1, faces: blast.dieFaces, type, options, numbers: () => null, lookup }
    const ruled = damageRules(actor, w, selectors)
    const damage = {
      key: `strike-damage:${g.uid}`, label: `${g.name} damage`, ...(melee ? { attribute: 'str' } : {}), selectors, options, lookup,
      base: [], damage: { number: ruled.number, faces: ruled.faces, type: ruled.type, extra: ruled.extra }, moment: ruled.situational,
    }
    return [withPenalty(attack, actor), damage]
  })
}
