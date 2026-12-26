// Damage a swarm or horde takes for its character: weakness is added before resistance comes off (Player Core, "Immunities,
// Weaknesses and Resistances"), and no resistance takes it below 0.

/** `kinds`: the keys of the rules that apply to this damage. @returns {{ amount: number, lines: string[] }} */
export function incomingDamage(rules, amount, kinds = []) {
  const lines = []
  let total = Math.max(0, Math.trunc(amount) || 0)
  if (!total || !rules) return { amount: total, lines }
  for (const w of rules.weak) if (kinds.includes(w.key)) { total += w.value; lines.push(`+${w.value} weakness (${w.label})`) }
  for (const r of rules.resist) {
    if (!kinds.includes(r.key)) continue
    const off = Math.min(total, r.value)
    total -= off
    lines.push(`−${off} resistance (${r.label})`)
  }
  return { amount: total, lines }
}
