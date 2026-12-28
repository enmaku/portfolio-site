// #940: condition picker search. An exact name wins, then a name prefix, then a name substring, then a
// summary-only match; equal matches list Common conditions first (as the empty picker does), then A–Z.
export function parseConditionQuery(q) {
  const m = q.trim().match(/^(.*?)\s*(\d+)?$/)
  return { text: (m?.[1] || '').toLowerCase(), n: m?.[2] ? Number(m[2]) : null }
}

const matchRank = (c, text) => {
  const name = c.name.toLowerCase()
  return name === text ? 0 : name.startsWith(text) ? 1 : name.includes(text) ? 2 : 3
}

export function rankConditions(list, text) {
  if (!text) return [...list].sort((a, b) => a.name.localeCompare(b.name))
  return [...list].sort((a, b) => matchRank(a, text) - matchRank(b, text) || Number(!!b.common) - Number(!!a.common) || a.name.localeCompare(b.name))
}
