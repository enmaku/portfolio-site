// Toy: familiars, eidolons and followers as `choices.pets` records, and back. The engine has no rules for these kinds yet; their
// tickets give them a module in engine/pets and delete this.
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-')
const ref = (category, name) => ({ id: `${category}:${slug(name)}`, name })
const OPTION = { Skilled: 'skilled', 'Fast Movement': 'fastSpeed', Resistance: 'resist' }

export const TOY_KINDS = ['familiar', 'eidolon', 'follower']

export function toRecord(key, p) {
  const kind = key.replace(/-\d+$/, '')
  const head = { key, kind, ...(p.name ? { name: p.name } : {}), ...(p.imported ? { imported: true } : {}) }
  if (kind === 'familiar') {
    const abilities = p.abilities.map((n) => {
      const option = OPTION[n] && p[OPTION[n]]
      return { ability: ref('familiarAbility', n), ...(option?.length ? { option } : {}) }
    })
    return { ...head, familiar: { form: p.form, abilities } }
  }
  if (kind === 'eidolon') {
    const boosts = Object.fromEntries(Object.entries(p.boosts).filter(([, v]) => v).map(([level, v]) => [level, v.map((a) => a.toLowerCase())]))
    return { ...head, eidolon: { type: ref('eidolonType', p.type), preset: p.preset, boosts, evolutions: p.evolutions } }
  }
  return { ...head, ...(p.unsupported ? { unsupported: { grantedByName: p.unsupported } } : {}), follower: { type: p.type, tier: p.tier } }
}

export function fromRecord(record) {
  const head = { name: record.name || '', imported: !!record.imported }
  if (record.kind === 'familiar') {
    const own = record.familiar || {}
    const option = (n) => own.abilities?.find((a) => a.ability.name === n)?.option
    return { ...head, form: own.form || null, abilities: (own.abilities || []).map((a) => a.ability.name), skilled: option('Skilled') || null, fastSpeed: option('Fast Movement') || null, resist: [...(option('Resistance') || [])] }
  }
  if (record.kind === 'eidolon') {
    const own = record.eidolon
    const boosts = Object.fromEntries([5, 10, 15, 20].map((level) => [level, own.boosts?.[level]?.map((a) => a[0].toUpperCase() + a.slice(1)) || null]))
    return { ...head, type: own.type.name, preset: own.preset, boosts, evolutions: [...(own.evolutions || [])] }
  }
  return { ...head, type: record.follower?.type || null, tier: record.follower?.tier || '', unsupported: record.unsupported?.grantedByName || null }
}
