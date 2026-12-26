// What an entry gives in its own fields rather than in rule elements: the ancestry's vision, and the senses of a feat's or
// feature's `subfeatures` (its proficiencies are read in actor.js, its languages by the build). Darkvision "special" clauses follow Foundry (item/feat/document.ts): it needs low-light
// vision from the ancestry (`ancestry`) or from anywhere (`llv`), or the feat twice (`second`).

export function originFacts(actor, entries, ancestry) {
  const vision = ancestry?.system.vision
  const fact = (entry, type, data = {}) => actor.facts.push({ kind: 'sense', entry: entry.id, from: entry.name, type, acuity: data.acuity || 'precise', range: data.range ?? null })
  if (vision && vision !== 'normal') { fact(ancestry, vision); actor.options.add(`self:${vision}:from-ancestry`) }

  const lowLight = (e) => e.system.subfeatures?.senses?.['low-light-vision'] || e.system.rules?.some((r) => r.key === 'Sense' && r.selector === 'low-light-vision')
  for (const { entry } of entries) {
    for (const [type, data] of Object.entries(entry.system.subfeatures?.senses || {})) {
      if (type === 'darkvision' && Object.values(data.special || {}).includes(true)) {
        const { special } = data
        const met = (special.ancestry && vision === 'low-light-vision') || (special.second && entries.filter((x) => x.entry === entry).length > 1)
          || (special.llv && (vision === 'low-light-vision' || entries.some((x) => x.entry !== entry && lowLight(x.entry))))
        if (vision === 'darkvision' || !met) continue
      }
      fact(entry, type, data)
    }
  }
}
