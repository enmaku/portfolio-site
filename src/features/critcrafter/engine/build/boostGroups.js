// The attribute boosts of one slot, by where they come from. Inside one source every boost goes to a different attribute;
// boosts from different sources stack (Player Core, "Attribute Boosts").
import { valueOf } from '../character.js'
import { ATTRIBUTES, ATTRIBUTE_LABEL } from '../text/labels.js'

const group = (key, label, extra) => ({ key, label, fixed: [], flaws: [], count: 0, options: [], not: null, missing: null, note: null, canAlternate: false, ...extra })
const isFree = (list) => list.length === ATTRIBUTES.length

/** @returns groups { key, label, fixed, flaws, count, options, not?, missing?, note?, canAlternate } */
export function boostGroups(build, slot, value = {}) {
  if (slot.id !== 'boosts-1') return [group('free', 'Free boosts', { count: 4, options: ATTRIBUTES })]
  const origin = (category) => build.entries.find((e) => e.entry.category === category)?.entry
  const [ancestry, background, cls] = ['ancestry', 'background', 'class'].map(origin)
  const out = []
  // An Unsupported ancestry or background (#952) has no rules here: two free boosts from each, so the step can be finished.
  const unsupportedName = (id) => { const v = valueOf(build.character, id); return v?.unsupported ? v.name : null }
  const [oddAncestry, oddBackground] = ['ancestry', 'background'].map(unsupportedName)
  const twoFree = (key, label) => group(key, label, { count: 2, options: ATTRIBUTES, note: 'Unsupported: two free boosts', unsupported: true })

  if (oddAncestry) out.push(twoFree('ancestry', `Ancestry: ${oddAncestry}`))
  else if (!ancestry) out.push(group('ancestry', 'Ancestry', { missing: 'Choose an ancestry first' }))
  else {
    const sets = Object.values(ancestry.system.boosts || {}).map((b) => b.value).filter((v) => v.length)
    const swap = build.entries.flatMap((e) => e.entry.system.rules || []).find((r) => r.key === 'AncestryBoostSwap')
    const moved = (list, move) => list.map((a) => (move && a === move.from ? move.to : a))
    const fixed = moved(sets.filter((v) => v.length === 1).flat(), swap?.boost)
    const flaws = moved(Object.values(ancestry.system.flaws || {}).flatMap((f) => f.value), swap?.flaw)
    // Any ancestry may take two free boosts and no flaw instead of its own (Player Core, "Alternate Ancestry Boosts").
    const canAlternate = fixed.length > 0
    const alternate = canAlternate && !!value.alternateAncestryBoosts
    out.push(group('ancestry', `Ancestry: ${ancestry.name}`, alternate ? { count: 2, options: ATTRIBUTES, canAlternate }
      : { fixed, flaws, count: sets.length - fixed.length, options: ATTRIBUTES.filter((a) => !fixed.includes(a)), canAlternate }))
  }

  if (oddBackground) out.push(twoFree('backgroundFree', `Background: ${oddBackground}`))
  else if (!background) out.push(group('background', 'Background', { missing: 'Choose a background first' }))
  else {
    const sets = Object.values(background.system.boosts || {}).map((b) => b.value).filter((v) => v.length)
    const limited = sets.filter((v) => !isFree(v))
    const free = sets.length - limited.length
    limited.forEach((options, i) => out.push(group(i ? `background${i + 1}` : 'background', `Background: ${background.name}`, { count: 1, options, note: `One of ${options.map((a) => ATTRIBUTE_LABEL[a]).join(' or ')}` })))
    if (free) out.push(group('backgroundFree', `Background: ${background.name} (free)`, { count: free, options: ATTRIBUTES, not: limited.length ? 'background' : null, note: limited.length ? 'Different from the one above' : null }))
  }

  if (!cls) out.push(group('class', 'Class', { missing: 'Choose a class first' }))
  else {
    // Some choices add key attributes by what they grant (the eldritch trickster's dedication): table:key-attributes-*.
    const granted = build.book.grantedKeys.filter((r) => build.entries.some((e) => e.entry.id === r.granted && e.parent?.entry.id === r.from)).flatMap((r) => r.keys)
    const options = [...new Set([...cls.system.keyAbility.value, ...build.entries.flatMap((e) => e.entry.system.subfeatures?.keyOptions || []), ...granted])]
    const label = `Class: ${cls.name} key attribute`
    out.push(group('class', label, options.length === 1 ? { fixed: options } : options.length ? { count: 1, options } : { missing: 'Finish the class choices first' }))
  }
  out.push(group('free', 'Four free boosts', { count: 4, options: ATTRIBUTES }))
  return out
}

/** The stored picks of a group that still fit it: a changed background or class drops the ones that don't. */
export function taken(group, value, groups) {
  if (group.missing) return []
  const other = group.not ? taken(groups.find((g) => g.key === group.not), value, groups) : []
  return [...new Set(value[group.key] || [])].filter((a) => group.options.includes(a) && !other.includes(a)).slice(0, group.count)
}

/** The class's key attribute, or null while it isn't chosen. */
export function keyAttributeOf(build) {
  const slot = build.slots.find((s) => s.id === 'boosts-1')
  if (!slot) return null
  const value = valueOf(build.character, slot.id) || {}
  const groups = boostGroups(build, slot, value)
  const own = groups.find((g) => g.key === 'class')
  return own.fixed[0] || taken(own, value, groups)[0] || null
}
