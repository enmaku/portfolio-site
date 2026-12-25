const SAVES = { fortitude: ['Fortitude', 'con'], reflex: ['Reflex', 'dex'], will: ['Will', 'wis'] }

export default function saves({ actor, attribute, proficiency }) {
  return Object.entries(SAVES).map(([id, [label, a]]) => {
    const { rank } = actor.data.system.saves[id]
    return { key: `save:${id}`, label, rank, attribute: a, selectors: [id, 'saving-throw', `${a}-based`, 'all', 'check'], options: ['check:type:saving-throw', `check:statistic:${id}`], base: [attribute(a), ...proficiency(rank, actor.rankFrom[`system.saves.${id}.rank`])] }
  })
}
