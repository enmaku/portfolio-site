// Toy: what automatic bonus progression adds to the engine's numbers (#673). #743 gives the engine these lines and deletes this.

/** The engine's lines of one stat with the bonuses worked in. `lines` are { label, v, type, … }. */
export function withAbp(key, lines, abp) {
  if (!abp) return lines
  const [v, label] = key === 'ac' ? [abp.def, 'Defense potency'] : key.startsWith('save:') ? [abp.save, 'Saving throw potency'] : key === 'perception' ? [abp.perc, 'Perception potency'] : [0]
  return v ? [...lines, { label: `${label} (automatic bonus progression)`, v }] : lines
}
