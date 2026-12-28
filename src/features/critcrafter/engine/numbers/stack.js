// How bonuses and penalties combine: of one type only the highest bonus and the worst penalty count; untyped ones all do
// (Player Core, "Bonuses and Penalties"). A proficiency bonus is the rank and the level together.
const LIMITED = ['item', 'potency', 'status', 'circumstance', 'proficiency']

/** @param {Line[]} base lines that always count @param modifiers lines that compete with each other and with the base
 *  Returns every line in order; one that lost has `struck` and a `note`. */
export function stack(base, modifiers) {
  const lines = [...base, ...unique(modifiers)].map((l) => ({ ...l }))
  // One attribute counts: the best, when something offers another in its place.
  if (lines.some((l) => l.modifier && l.type === 'ability')) {
    const offered = lines.filter((l) => l.type === 'ability')
    const best = offered.reduce((a, b) => (a.value >= b.value ? a : b))
    for (const l of offered) if (l !== best) { l.struck = true; l.note = `${best.label} is used instead` }
  }
  for (const type of LIMITED) {
    const own = lines.filter((l) => !l.struck && (l.type === type || (type === 'proficiency' && l.type === 'level')))
    if (type === 'proficiency') { bestProficiency(own); continue }
    for (const side of [own.filter((l) => l.value > 0), own.filter((l) => l.value < 0)]) {
      const best = side.reduce((a, b) => (a && Math.abs(a.value) >= Math.abs(b.value) ? a : b), null)
      for (const l of side) if (l !== best) lose(l, best)
    }
  }
  return lines
}
function bestProficiency(own) {
  const base = own.filter((l) => !l.modifier)
  const sum = base.reduce((t, l) => t + l.value, 0)
  const top = own.filter((l) => l.modifier).reduce((a, b) => (a && a.value >= b.value ? a : b), null)
  if (!top) return
  for (const l of own) if (l.modifier ? l !== top || top.value <= sum : top.value > sum) lose(l, l.modifier && l !== top ? top : l.modifier ? { label: 'the proficiency bonus' } : top)
}
const lose = (line, winner) => { line.struck = true; line.note = `doesn't stack with ${winner.label}` }
/** The same rule entry taken and granted gives its modifier once; different entries still compete as duplicates. */
function unique(modifiers) {
  const seen = new Set()
  return modifiers.filter((l) => {
    if (!l.modifier) return true
    const key = JSON.stringify([l.entry, l.slug, l.label, l.value, l.type, l.note, l.cond])
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export const total = (lines) => lines.reduce((t, l) => t + (l.struck ? 0 : l.value), 0)
