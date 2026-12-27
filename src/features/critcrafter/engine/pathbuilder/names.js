// Finding what a Pathbuilder export names among the entries the engine offers.

// Every name of the rules is compared with every name of an export, so each is worked out once.
const once = (read) => {
  const known = new Map()
  return (name) => { if (!known.has(name)) known.set(name, read(name)); return known.get(name) }
}

/** A name as it is compared: no accents, apostrophes or punctuation (the bundle's alias rows are keyed the same way). */
export const nameKey = once((name) => String(name ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['‘’ʼ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim())
// Pathbuilder writes some feature names in another word order ("Tome Adept Benefit").
const words = once((name) => nameKey(name).split(' ').sort().join(' '))
const bare = once((name) => name.replace(/\s*\([^()]*\)$/, ''))

// "Thief Racket" is the Thief: the word Pathbuilder adds is what the option is a kind of ("rogue-racket").
const kindOf = (name, o) => (o.system?.traits?.otherTags || []).some((tag) => nameKey(name) === `${nameKey(o.name)} ${tag.split('-').pop()}`)

/** The options that `name` can mean, best first: exact name, the name without its "(Orc)" suffix, the alias table, the same words. */
export function matching(book, options, name) {
  // Pathbuilder names an element where the rules name its gate, and may add a variant in brackets ("Draconic (Divine)").
  const names = [name, bare(name), name.replace(/^(Air|Earth|Fire|Metal|Water|Wood) Element$/, '$1 Gate')]
  // Pathbuilder names a class choice with its group ("Arcane Thesis: Improved Familiar Attunement"): try the option alone too.
  const said = String(name ?? '')
  const after = said.includes(': ') ? said.slice(said.indexOf(': ') + 2) : null
  if (after) names.push(after)
  // "Draconic (Time)" names the option inside the parentheses; "Bloodline: Draconic (Arcane)" names its group.
  const inner = !said.includes(': ') && said.match(/^\(?.*?\)?\s*\(([^()]*)\)$/)
  if (inner) names.push(inner[1])
  // A gate junction's Pathbuilder name ends in "Junction" ("Skill Junction" is the Skill junction).
  for (const n of [...names]) { const short = n.replace(/\s+Junction$/i, ''); if (short !== n) names.push(short) }
  const found = new Set()
  for (const said of new Set(names)) {
    const key = nameKey(said)
    const aliased = book.aliasIds(key)
    for (const fits of [(o) => nameKey(o.name) === key, (o) => nameKey(bare(o.name)) === key, (o) => aliased.includes(o.id), (o) => words(o.name) === words(said), (o) => kindOf(said, o), (o) => typeof o.id === 'string' && nameKey(o.id) === key, (o) => typeof o.value === 'string' && nameKey(o.value) === key]) {
      for (const o of options) if (fits(o)) found.add(o)
    }
    if (found.size && said === name) break
  }
  return [...found]
}
