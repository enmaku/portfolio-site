// 10 + the key attribute + proficiency in the class's DC. There is none before a class is chosen.
export default function classDc({ actor, attribute, proficiency }) {
  const { details, proficiencies, keyAttribute } = actor.data.system
  const slug = details.class.trait
  if (!slug) return null
  const { rank } = proficiencies.classDCs[slug]
  return { key: 'class-dc', label: 'Class DC', selectors: ['class', 'class-dc', slug, ...(keyAttribute ? [`${keyAttribute}-based`] : []), 'all'], rank, attribute: keyAttribute, base: [{ label: 'Base', value: 10, type: 'base' }, keyAttribute && attribute(keyAttribute), ...proficiency(rank, actor.rankFrom[`system.proficiencies.classDCs.${slug}.rank`])] }
}
