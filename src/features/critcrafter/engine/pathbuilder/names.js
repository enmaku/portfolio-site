// Finding what a Pathbuilder export names among the entries the engine offers.

/** A name as it is compared: no accents, apostrophes or punctuation (the bundle's alias rows are keyed the same way). */
export const nameKey = (name) => String(name ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['‘’ʼ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()
// Pathbuilder writes some feature names in another word order ("Tome Adept Benefit").
const words = (name) => nameKey(name).split(' ').sort().join(' ')
const bare = (name) => name.replace(/\s*\([^()]*\)$/, '')

// "Thief Racket" is the Thief: the word Pathbuilder adds is what the option is a kind of ("rogue-racket").
const kindOf = (name, o) => (o.system?.traits?.otherTags || []).some((tag) => nameKey(name) === `${nameKey(o.name)} ${tag.split('-').pop()}`)

/** The options that `name` can mean, best first: exact name, the name without its "(Orc)" suffix, the alias table, the same words. */
export function matching(book, options, name) {
  const key = nameKey(name)
  const aliased = book.aliasIds(key)
  for (const fits of [(o) => nameKey(o.name) === key, (o) => nameKey(bare(o.name)) === key, (o) => aliased.includes(o.id), (o) => words(o.name) === words(name), (o) => kindOf(name, o)]) {
    const found = options.filter(fits)
    if (found.length) return found
  }
  return []
}
