// The entries a prerequisite can name, by the words the books use: "Battle Medicine", "maestro muse", "abyssal merfolk heritage".
import { optionOf } from '../rulebook.js'

export const plain = (s) => s.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim()
const OWN = ['feat', 'classFeature', 'ancestryFeature', 'heritage', 'class', 'ancestry']

const indexes = new WeakMap()
function indexOf(book) {
  if (!indexes.has(book)) indexes.set(book, build(book))
  return indexes.get(book)
}

function build(book) {
  const index = { full: new Map(), base: new Map(), kinds: new Map() }
  const put = (map, key, entry) => map.set(key, [...(map.get(key) || []), entry])
  // An action counts only when an entry grants it: otherwise nothing says whether the character has it.
  const granted = new Set(OWN.flatMap((c) => book.list(c)).flatMap((e) => [...(e.system.rules || []).filter((r) => r.key === 'GrantItem').map((r) => r.uuid), ...Object.values(e.system.items || {}).map((i) => i.uuid)]))
  const entries = [...OWN.flatMap((c) => book.list(c)), ...book.list('action').filter((e) => granted.has(e.id))]
  for (const e of entries) {
    const name = plain(e.name)
    put(index.full, name, e)
    const base = name.replace(/ \([^)]*\)$/, '')
    if (base !== name) put(index.base, base, e)
    if (e.category === 'heritage') put(index.kinds, 'heritage', e)
    // Foundry tags a class feature's options with their kind: "bard-muse", "magus-hybrid-study".
    if (e.category === 'classFeature') {
      for (const tag of e.system.traits?.otherTags || []) {
        const words = tag.split('-')
        for (let i = 0; i < words.length; i++) put(index.kinds, words.slice(i).join(' '), e)
      }
    }
  }
  return index
}

/** The roll options of the entries with this name, or []. One published name can be several entries: "Animal Companion (Ranger)". */
export function optionsNamed(book, text) {
  const { full, base, kinds } = indexOf(book)
  const name = plain(text)
  const found = [...(full.get(name) || []), ...(base.get(name) || [])]
  return [...new Set((found.length ? found : namedLike(book, name) || ofKind(kinds, name) || []).map(optionOf))]
}

/** "Opening Stance (Fighter)" where only the fighter has one and Foundry leaves the bracket out. */
function namedLike(book, name) {
  const m = name.match(/^(.+) \((\w+)\)$/)
  const found = m && indexOf(book).full.get(m[1])?.filter((e) => e.system.traits?.value?.includes(m[2]))
  return found?.length ? found : null
}

function ofKind(kinds, name) {
  const words = name.split(' ')
  for (let i = 1; i < words.length; i++) {
    const own = words.slice(0, i).join(' ')
    const found = kinds.get(words.slice(i).join(' '))?.filter((e) => [own, name].includes(plain(e.name).replace(/ \([^)]*\)$/, '')))
    if (found?.length) return found
  }
  return null
}

/** Every option of a kind: "oracle mystery" or "mystery", "heritage". */
export const optionsOfKind = (book, kind) => [...new Set((indexOf(book).kinds.get(plain(kind)) || []).map(optionOf))]
export const isKind = (book, words) => indexOf(book).kinds.has(plain(words))
