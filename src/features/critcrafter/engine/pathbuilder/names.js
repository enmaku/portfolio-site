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

// Options are filtered on several keys for every name: index an option list once (the lists are the book's own arrays).
const indexed = new WeakMap()
const push = (map, key, o) => {
  const list = map.get(key)
  if (list) list.push(o); else map.set(key, [o])
}
function indexOf(options) {
  let at = indexed.get(options)
  if (at) return at
  at = { name: new Map(), bare: new Map(), words: new Map(), kind: new Map(), id: new Map(), value: new Map() }
  for (const o of options) {
    push(at.name, nameKey(o.name), o)
    push(at.bare, nameKey(bare(o.name)), o)
    push(at.words, words(o.name), o)
    for (const tag of o.system?.traits?.otherTags || []) push(at.kind, `${nameKey(o.name)} ${tag.split('-').pop()}`, o)
    if (typeof o.id === 'string') push(at.id, nameKey(o.id), o)
    if (typeof o.value === 'string') push(at.value, nameKey(o.value), o)
  }
  indexed.set(options, at)
  return at
}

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
  const at = indexOf(options)
  for (const said of new Set(names)) {
    const key = nameKey(said)
    const aliased = book.aliasIds(key)
    for (const list of [at.name.get(key), at.bare.get(key)]) if (list) for (const o of list) found.add(o)
    if (aliased.length) for (const o of options) if (aliased.includes(o.id)) found.add(o)
    const sameWords = at.words.get(words(said))
    if (sameWords) for (const o of sameWords) found.add(o)
    const kind = at.kind.get(key)
    if (kind) for (const o of kind) found.add(o)
    const byId = at.id.get(key)
    if (byId) for (const o of byId) found.add(o)
    const byValue = at.value.get(key)
    if (byValue) for (const o of byValue) found.add(o)
    if (found.size && said === name) break
  }
  return [...found]
}
