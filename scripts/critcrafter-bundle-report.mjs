/** Console lines for a bundle build: what is in, per category and book, and what was decided along the way. */

const sum = (list) => list.reduce((total, c) => total + c.entries, 0)

/** One row per book, biggest first; one column per category. */
function countTable(counts) {
  const categories = [...new Set(counts.map((c) => c.category))].sort()
  const books = [...Map.groupBy(counts, (c) => c.title)].sort((a, b) => sum(b[1]) - sum(a[1]) || (a[0] < b[0] ? -1 : 1))
  const row = (title, list) => {
    const cells = categories.map((category) => sum(list.filter((c) => c.category === category)) || '')
    return [sum(list), ...cells, title]
  }
  const rows = [['entries', ...categories, 'book'], ...books.map(([title, list]) => row(title, list)), row('total', counts)]
  return rows.map((cells) =>
    cells.map((cell, i) => (i === cells.length - 1 ? cell : String(cell).padStart(Math.max(7, String(rows[0][i]).length)))).join('  '),
  )
}

const tally = (list, keyOf) => [...Map.groupBy(list, keyOf)].map(([key, group]) => `${group.length} ${key}`)

/** @param {object} report `report` of buildRulesBundle */
export function bundleReportLines(report) {
  const { counts, classes, ancestries, multiclass, reached, removed, namesOutside, gone } = report
  const lines = [
    ...countTable(counts),
    `${classes.length} remastered classes, ${ancestries.length} remastered ancestries, ${Object.keys(multiclass).length} multiclass archetypes`,
    `Outside the boundary's own rules but reached from it: ${tally(reached, (r) => `by ${r.via}`).join(', ') || 'none'}`,
    `References removed on purpose: ${removed.length}`,
    ...tally(removed, (r) => r.reason).map((line) => `  ${line}`),
  ]
  const missing = classes.filter((name) => !multiclass[name])
  if (missing.length) lines.push(`WARNING: classes without a multiclass archetype: ${missing.join(', ')}`)
  if (namesOutside.length) lines.push(`Pathbuilder names for entries outside the boundary: ${namesOutside.join(', ')}`)
  if (gone.length) lines.push(`WARNING: ids gone since the published bundle, without an alias: ${gone.join(', ')}`)
  return lines
}
