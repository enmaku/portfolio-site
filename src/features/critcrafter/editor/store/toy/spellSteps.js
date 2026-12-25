// Toy: a wizard's "Spellbook" step at every level, before the level's feats. The spell tickets add a slot source to the engine
// instead (engine/build/sources) and delete this.
export function spellSteps(slots) {
  if (slots.find((s) => s.id === 'class')?.ref !== 'class:wizard') return slots
  const out = []
  for (let level = 1; level <= 20; level++) {
    const own = slots.filter((s) => s.level === level)
    const at = own.findIndex((s) => s.kind === 'feat')
    const step = { id: `spl${level}`, level, kind: 'spells', cat: null, label: level === 1 ? 'Spellbook: starting spells' : 'Spellbook: new spells', value: null, ref: null, text: '', status: null, problems: [], grantedBy: null }
    out.push(...own.slice(0, at < 0 ? own.length : at), step, ...(at < 0 ? [] : own.slice(at)))
  }
  return out
}
