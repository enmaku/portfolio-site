// How many formulas a character's class and feats have given by a level (tables/formulas-*.json). A row is
//   { from, count?, perLevel?, attribute? }: whoever has `from` got `count`, `perLevel` more at each level after the one they got it
//   at, and as many as the `attribute` modifier (at least 1). A count to show, never a limit: the formula book isn't tracked.
export function formulasOf(build, level, attributes) {
  const have = build.inPlay(level)
  let total = 0
  for (const row of build.book.formulas) {
    const got = have.find((e) => e.entry.id === row.from)
    if (!got) continue
    total += (row.count || 0) + (row.perLevel || 0) * (level - got.level) + (row.attribute ? Math.max(1, attributes[row.attribute].modifier) : 0)
  }
  return total
}
