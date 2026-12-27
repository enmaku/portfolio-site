// Languages: refs { id: "language:elven", name }, or { custom: "Any name" } for one the rules bundle doesn't know.
import { extraLanguages } from '../sources/languages.js'
import { languageName } from '../../rulebook.js'
import { valueOf } from '../../character.js'

const nameOf = (x) => x.name || x.custom
const keyOf = (x) => nameOf(x).trim().toLowerCase()
const COMMON = { id: 'language:common', name: 'Common' }
const ancestryOf = (build) => build.entries.find((e) => e.entry.category === 'ancestry')?.entry
/** An imported ancestry outside the rules bundle is kept by name only: it grants no languages the editor knows. */
const unsupportedAncestry = (build) => valueOf(build.character, 'ancestry')?.unsupported || null
const ancestryChosen = (build) => !!ancestryOf(build) || !!unsupportedAncestry(build)

export function countOf(build, slot) {
  if (slot.count) return slot.count
  const more = extraLanguages(build, slot.level) - extraLanguages(build, slot.level - 1)
  if (slot.level > 1) return more
  const ancestry = ancestryOf(build)
  return ancestry ? more + (ancestry.system.additionalLanguages?.count || 0) : 0
}
/** Languages known up to a level without choosing: the ancestry's and those an entry grants, then the ones chosen (in the steps before `slot`, if given). */
export function knownLanguages(build, level, slot = null) {
  const taught = build.inPlay(level).flatMap((e) => e.entry.system.subfeatures?.languages?.granted || [])
  const given = [...(ancestryOf(build)?.system.languages?.value || []), ...taught, ...build.at(level).data.system.build.languages.granted.map((g) => g?.slug || g)].map((slug) => ({ id: `language:${slug}`, name: languageName(slug) }))
  const steps = slot ? build.slots.slice(0, build.slots.indexOf(slot)) : build.slots
  const chosen = steps.filter((s) => s.kind === 'languages' && s.level <= level).flatMap((s) => valueOf(build.character, s.id) || [])
  const seen = new Set()
  return [...given, ...chosen].filter((x) => !seen.has(keyOf(x)) && seen.add(keyOf(x))).map((x) => ({ ...x, name: nameOf(x) }))
}
/** The picks the character knows anyway. */
function repeats({ build, slot, value }) {
  const known = new Set(knownLanguages(build, slot.level, slot).map(keyOf))
  return (value || []).filter((x) => known.has(keyOf(x)))
}
/** A typed or picked language: one of the rules', whatever its capitals, or a custom one. */
function named(book, x) {
  if (typeof x !== 'string') return x.custom ? named(book, x.custom) : x
  const key = x.trim().toLowerCase()
  return [COMMON, ...book.languages].find((l) => l.id === key || keyOf(l) === key) || (key ? { custom: x.trim() } : null)
}

export default {
  store(value, { build }) {
    const out = (value || []).map((x) => named(build.book, x)).filter(Boolean)
    return out.length ? out.filter((x, i) => out.findIndex((y) => keyOf(y) === keyOf(x)) === i) : undefined
  },
  text: ({ value }) => (value || []).map(nameOf).join(', '),
  filled(ctx) {
    const { build, slot, value } = ctx
    return (slot.level > 1 || !!slot.count || ancestryChosen(build)) && (value || []).length - repeats(ctx).length >= countOf(build, slot)
  },
  problems(ctx) {
    const { build, slot, value } = ctx
    const n = countOf(build, slot)
    const known = repeats(ctx)
    return [
      ...known.map((x) => ({ code: `known:${nameOf(x)}`, ok: false, text: nameOf(x), why: 'already known without this choice' })),
      ...((value || []).length - known.length > n ? [{ code: 'too-many', ok: false, text: 'Too many languages', why: `${value.length} chosen, ${n} to choose` }] : []),
    ]
  },
  choice({ build, slot, value, without }) {
    const known = knownLanguages(without, slot.level)
    const has = new Set(known.map(keyOf))
    const extra = (value || []).filter((x) => x.custom && !has.has(keyOf(x))).map((x) => ({ id: x.custom, name: x.custom, why: '' }))
    return {
      count: countOf(build, slot),
      notes: slot.level > 1 || slot.count || ancestryOf(build) ? [] : unsupportedAncestry(build) ? ["Unsupported ancestry: its languages aren't applied."] : ['Choose an ancestry first.'],
      options: [...known.map((x) => ({ id: x.id || x.custom, name: nameOf(x), why: 'Already known' })), ...build.book.languages.filter((l) => !has.has(keyOf(l))).map((l) => ({ ...l, why: '' })), ...extra],
    }
  },
}
