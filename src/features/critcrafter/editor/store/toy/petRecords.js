// Toy: eidolons and followers as `choices.pets` records, and back. The engine has no rules for these kinds yet; their
// tickets give them a module in engine/pets and delete this.
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-')
const ref = (category, name) => ({ id: `${category}:${slug(name)}`, name })

export const TOY_KINDS = ['eidolon', 'follower']

export function toRecord(key, p) {
  const kind = key.replace(/-\d+$/, '')
  const head = { key, kind, ...(p.name ? { name: p.name } : {}), ...(p.imported ? { imported: true } : {}) }
  if (kind === 'eidolon') {
    const boosts = Object.fromEntries(Object.entries(p.boosts).filter(([, v]) => v).map(([level, v]) => [level, v.map((a) => a.toLowerCase())]))
    return { ...head, eidolon: { type: ref('eidolonType', p.type), preset: p.preset, boosts, evolutions: p.evolutions } }
  }
  return { ...head, ...(p.unsupported ? { unsupported: { grantedByName: p.unsupported } } : {}), follower: { type: p.type, tier: p.tier } }
}

export function fromRecord(record) {
  const head = { name: record.name || '', imported: !!record.imported }
  if (record.kind === 'eidolon') {
    const own = record.eidolon
    const boosts = Object.fromEntries([5, 10, 15, 20].map((level) => [level, own.boosts?.[level]?.map((a) => a[0].toUpperCase() + a.slice(1)) || null]))
    return { ...head, type: own.type.name, preset: own.preset, boosts, evolutions: [...(own.evolutions || [])] }
  }
  return { ...head, type: record.follower?.type || null, tier: record.follower?.tier || '', unsupported: record.unsupported?.grantedByName || null }
}
