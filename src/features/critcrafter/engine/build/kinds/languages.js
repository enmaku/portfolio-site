// Languages: refs { id: "language:elven", name }, or { custom: "Any name" } for one the rules bundle doesn't know.
import { extraLanguages } from '../sources/languages.js'
import { languageName } from '../../rulebook.js'
import { valueOf } from '../../character.js'

const nameOf = (x) => x.name || x.custom
const ancestryOf = (build) => build.entries.find((e) => e.entry.category === 'ancestry')?.entry

export function countOf(build, slot) {
  const ancestry = ancestryOf(build)
  if (!ancestry) return 0
  return extraLanguages(build, slot.level) - extraLanguages(build, slot.level - 1) + (slot.level === 1 ? ancestry.system.additionalLanguages?.count || 0 : 0)
}
/** Languages known up to a level without choosing: the ancestry's and those an entry grants, then the ones chosen. */
export function knownLanguages(build, level) {
  const given = [...(ancestryOf(build)?.system.languages?.value || []), ...build.at(level).data.system.build.languages.granted.map((g) => g?.slug || g)].map((slug) => ({ id: `language:${slug}`, name: languageName(slug) }))
  const chosen = build.slots.filter((s) => s.kind === 'languages' && s.level <= level).flatMap((s) => valueOf(build.character, s.id) || [])
  const seen = new Set()
  return [...given, ...chosen].filter((x) => !seen.has(nameOf(x)) && seen.add(nameOf(x)))
}

export default {
  store(value, { build }) {
    const out = (value || []).map((x) => (typeof x === 'string' ? build.book.languages.find((l) => l.id === x || l.name === x) || { custom: x } : x))
    return out.length ? out.filter((x, i) => out.findIndex((y) => nameOf(y) === nameOf(x)) === i) : undefined
  },
  text: ({ value }) => (value || []).map(nameOf).join(', '),
  filled({ build, slot, value }) { return !!ancestryOf(build) && (value || []).length >= countOf(build, slot) },
  problems({ build, slot, value }) {
    const n = countOf(build, slot)
    return (value || []).length > n ? [{ code: 'too-many', ok: false, text: 'Too many languages', why: `${value.length} chosen, ${n} to choose` }] : []
  },
  choice({ build, slot, value, without }) {
    const known = knownLanguages(without, slot.level)
    const has = new Set(known.map(nameOf))
    const extra = (value || []).filter((x) => x.custom).map((x) => ({ id: x.custom, name: x.custom, why: '' }))
    return {
      count: countOf(build, slot), notes: ancestryOf(build) ? [] : ['Choose an ancestry first.'],
      options: [...known.map((x) => ({ id: x.id || x.custom, name: nameOf(x), why: 'Already known' })), ...build.book.languages.filter((l) => !has.has(l.name)).map((l) => ({ ...l, why: '' })), ...extra],
    }
  },
}
