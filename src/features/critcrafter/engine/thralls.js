// The necromancer's thralls (Impossible Magic pg. 27-28), which Foundry has no statistics for: hand-authored in
// tables/thralls-necromancer.json. A thrall is not a pet: it is created in play, has no card on the Pets tab and nothing is
// kept of it. What a character can show is the stat block, whose Strike uses their spell attack, and the limit that source
// creates them by: the class's Create Thrall cantrip, or the dedication's single action.
//   thrallsOf(build, level) -> [{ key, kind, name, since, attack,
//     stats: { level, hp, speed, size, traits, immunities, duration, damage, note }, dice,
//     limit, also: [limits], notes: [texts], enhancement: { name, text } | null }]
// `attack` is a stat key; the view reads its value. `dice` is the Strike's count of d6, one more at 5th, 9th, 13th and 17th.
const TABLE = 'table:thralls-necromancer'

export function thrallsOf(build, level) {
  const table = build.book.get(TABLE)
  if (!table) return []
  const inPlay = build.inPlay(level)
  const had = (id) => inPlay.find((e) => e.entry.id === id)
  const { thrall } = table
  const out = []
  for (const source of table.sources) {
    const gives = had(source.from)
    if (!gives) continue
    const enhancement = table.enhancements.find((x) => had(x.from)) || null
    out.push({
      key: source.key, kind: source.key.split(':')[0], name: gives.entry.name, since: gives.level, attack: source.attack,
      stats: {
        ...thrall, speed: thrall.speed + (enhancement?.speed || 0),
        damage: enhancement?.damage || thrall.damage,
      },
      dice: thrall.dice + thrall.diceAt.filter((at) => level >= at).length,
      limit: source.limit,
      also: (source.also || []).filter((x) => had(x.from)).map((x) => x.limit),
      notes: (table.notes || []).filter((x) => had(x.from)).map((x) => x.text),
      enhancement: enhancement && { name: enhancement.name, text: enhancement.text },
    })
  }
  return out
}
