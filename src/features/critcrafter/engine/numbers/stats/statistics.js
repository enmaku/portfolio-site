// An entry's own statistic (rule element SpecialStatistic): stat "statistic:<slug>", the attribute and the proficiency of the class
// DC it extends, without the 10. `dc` is that and 10.
export default function statistics({ actor, attribute, proficiency }) {
  const { classDCs } = actor.data.system.proficiencies
  const { keyAttribute, details } = actor.data.system
  return actor.facts.filter((f) => f.kind === 'statistic').flatMap((f) => {
    const from = classDCs[f.extends]
    const a = f.attribute || (f.extends === details.class.trait ? keyAttribute : from?.attribute || from?.ability)
    if (!from?.rank || !a) return []
    const tradition = f.casting?.tradition
    return [{
      key: `statistic:${f.slug}`, label: f.label, rank: from.rank, attribute: a, dc: true,
      selectors: [f.slug, `${f.slug}-${f.attack ? 'attack-roll' : 'check'}`, `${a}-based`, 'all', 'check', ...(f.attack ? ['attack', 'attack-roll'] : []), ...(f.casting ? ['spell-attack', 'spell-attack-roll', ...(tradition ? [`${tradition}-spell-attack`] : [])] : [])],
      base: [attribute(a), ...proficiency(from.rank, actor.rankFrom[`system.proficiencies.classDCs.${f.extends}.rank`])],
    }]
  })
}
