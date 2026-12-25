// Free Archetype: an archetype feat at every even level (GM Core, "Free Archetype"). Ancestry Paragon: extra ancestry feats at
// 1, 3 and every fourth level after (Gamemastery Guide, "Ancestry Paragon"). With the rule off a filled slot stays, dormant: kept, not counted.
import { PHASE, LEVELS } from '../levels.js'
import { refOf } from '../../character.js'
import { featSlot } from './feats.js'

const RULES = [
  { key: 'freeArchetype', id: 'archetype', category: 'archetype', label: 'Archetype feat', at: LEVELS.filter((l) => l % 2 === 0) },
  { key: 'ancestryParagon', id: 'ancestry-paragon', category: 'ancestry', label: 'Ancestry feat', at: [1, 3, 7, 11, 15, 19] },
]
export default function variants(build) {
  for (const { key, id, category, label, at } of RULES) {
    if (!at.includes(build.level)) continue
    const slot = { id: `${id}-${build.level}`, category, label, phase: PHASE.variants, variant: key }
    if (build.character.variants[key]) featSlot(build, slot)
    else if (refOf(build.character, slot.id)) featSlot(build, { ...slot, dormant: true })
  }
}
