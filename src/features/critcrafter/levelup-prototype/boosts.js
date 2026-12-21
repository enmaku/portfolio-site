// PROTOTYPE, THROWAWAY (#664). Ability boosts grouped by source. Within one source each boost goes to a different
// attribute; boosts from different sources stack. A boost slot's value is { [sourceKey]: [attributes picked] };
// fixed boosts and flaws are derived from the current ancestry, so changing ancestry, background or class re-derives them.
export const ATTRS = ['Str', 'Dex', 'Con', 'Int', 'Wis', 'Cha']

// Toy data for the few entries the prototype names; anything else falls back to the default.
const ANCESTRY = { Elf: { fixed: ['Dex', 'Int'], flaw: 'Con' }, Dwarf: { fixed: ['Con', 'Wis'], flaw: 'Cha' }, Gnome: { fixed: ['Con', 'Cha'], flaw: 'Str' }, Goblin: { fixed: ['Dex', 'Cha'], flaw: 'Wis' }, Halfling: { fixed: ['Dex', 'Wis'], flaw: 'Str' } }
const BACKGROUND = { Scholar: ['Int', 'Wis'], Acolyte: ['Int', 'Wis'], 'Field Medic': ['Con', 'Wis'], Criminal: ['Dex', 'Int'], Merchant: ['Int', 'Cha'], Noble: ['Int', 'Cha'], Sailor: ['Str', 'Dex'], Hunter: ['Dex', 'Wis'], Farmhand: ['Con', 'Wis'], Guard: ['Str', 'Cha'] }
const KEY = { Alchemist: ['Int'], Barbarian: ['Str'], Bard: ['Cha'], Champion: ['Str', 'Dex'], Cleric: ['Wis'], Druid: ['Wis'], Fighter: ['Str', 'Dex'], Investigator: ['Int'], Kineticist: ['Con'], Monk: ['Str', 'Dex'], Oracle: ['Cha'], Ranger: ['Str', 'Dex'], Rogue: ['Dex'], Sorcerer: ['Cha'], Summoner: ['Cha'], Swashbuckler: ['Dex'], Witch: ['Int'], Wizard: ['Int'], Animist: ['Wis'], Exemplar: ['Str', 'Dex'] }

// The sources of one boost slot. `who` is { anc, bg, cls }. Each source: key, label, fixed[], count, options[].
export function sources(slot, who, value = slot.value) {
  if (slot.id !== 'b1') return [{ key: 'free', label: 'Free boosts', fixed: [], count: 4, options: ATTRS }]
  const a = ANCESTRY[who.anc]
  const alt = !!value?.altAncestry && !!a
  const fixed = a && !alt ? a.fixed : []
  const out = []
  out.push(!who.anc ? { key: 'anc', label: 'Ancestry', missing: 'Choose an ancestry first' }
    : { key: 'anc', label: `Ancestry: ${who.anc}`, fixed, flaw: a && !alt ? a.flaw : null, count: fixed.length ? 1 : 2, options: ATTRS.filter((x) => !fixed.includes(x)), canAlt: !!a })
  if (!who.bg) out.push({ key: 'bg', label: 'Background', missing: 'Choose a background first' })
  else {
    const pair = BACKGROUND[who.bg] || ['Str', 'Con']
    out.push({ key: 'bg', label: `Background: ${who.bg}`, note: `One of ${pair.join(' or ')}`, fixed: [], count: 1, options: pair })
    out.push({ key: 'bgFree', label: `Background: ${who.bg} (free)`, note: 'Different from the one above', fixed: [], count: 1, options: ATTRS, not: 'bg' })
  }
  if (!who.cls) out.push({ key: 'cls', label: 'Class', missing: 'Choose a class first' })
  else {
    const k = KEY[who.cls] || ['Str']
    out.push(k.length === 1 ? { key: 'cls', label: `Class: ${who.cls} key attribute`, fixed: k, count: 0, options: [] }
      : { key: 'cls', label: `Class: ${who.cls} key attribute`, fixed: [], count: 1, options: k })
  }
  out.push({ key: 'free', label: 'Four free boosts', fixed: [], count: 4, options: ATTRS })
  return out
}
// The stored picks of one source that are still legal (a changed background or class drops the ones that no longer fit).
export function picked(value, src, all) {
  if (src.missing) return []
  const taken = src.not ? picked(value, all.find((s) => s.key === src.not), all) : []
  return (value?.[src.key] || []).filter((x, i, a) => src.options.includes(x) && !taken.includes(x) && a.indexOf(x) === i).slice(0, src.count)
}
export function tally(slot, who, value = slot.value) {
  const all = sources(slot, who, value)
  return { boosts: all.flatMap((s) => (s.missing ? [] : [...s.fixed, ...picked(value, s, all)])), flaws: all.map((s) => s.flaw).filter(Boolean) }
}
export const complete = (slot, who) => { const all = sources(slot, who); return all.every((s) => !s.missing && picked(slot.value, s, all).length === s.count) }
export const summary = (list) => ATTRS.map((a) => [a, list.filter((x) => x === a).length]).filter(([, n]) => n).map(([a, n]) => (n > 1 ? `${a} ×${n}` : a)).join(', ')
