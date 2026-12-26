// 10 + the key attribute + proficiency in the class's DC. There is none before a class is chosen. A class DC an archetype
// gives is stat "class-dc:<class>".
import { words } from '../../text/labels.js'

export default function classDc({ actor, attribute, proficiency }) {
  const { details, proficiencies, keyAttribute } = actor.data.system
  const own = details.class.trait
  return Object.entries(proficiencies.classDCs).flatMap(([slug, dc]) => {
    const { rank } = dc
    if (!rank) return []
    const mine = slug === own
    const key = mine ? keyAttribute : dc.attribute || dc.ability
    return [{ key: mine ? 'class-dc' : `class-dc:${slug}`, label: mine ? 'Class DC' : `${words(slug)} class DC`, selectors: ['class', 'class-dc', slug, ...(key ? [`${key}-based`] : []), 'all'], rank, attribute: key, base: [{ label: 'Base', value: 10, type: 'base' }, key && attribute(key), ...proficiency(rank, actor.rankFrom[`system.proficiencies.classDCs.${slug}.rank`])] }]
  })
}
