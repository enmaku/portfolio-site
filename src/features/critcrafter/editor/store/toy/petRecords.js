// Toy: eidolons as `choices.pets` records, and back. The engine has no rules for them yet; their ticket gives them a
// module in engine/pets and deletes this.
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-')
const ref = (category, name) => ({ id: `${category}:${slug(name)}`, name })

export const TOY_KINDS = ['eidolon']

export function toRecord(key, p) {
  const head = { key, kind: 'eidolon', ...(p.name ? { name: p.name } : {}), ...(p.imported ? { imported: true } : {}) }
  const boosts = Object.fromEntries(Object.entries(p.boosts).filter(([, v]) => v).map(([level, v]) => [level, v.map((a) => a.toLowerCase())]))
  return { ...head, eidolon: { type: ref('eidolonType', p.type), preset: p.preset, boosts, evolutions: p.evolutions } }
}

export function fromRecord(record) {
  const own = record.eidolon
  const boosts = Object.fromEntries([5, 10, 15, 20].map((level) => [level, own.boosts?.[level]?.map((a) => a[0].toUpperCase() + a.slice(1)) || null]))
  return { name: record.name || '', imported: !!record.imported, type: own.type.name, preset: own.preset, boosts, evolutions: [...(own.evolutions || [])] }
}
