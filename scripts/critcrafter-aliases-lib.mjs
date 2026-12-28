/**
 * The rules bundle's alias table (#712): old entry ids to new ones, and Pathbuilder display names to ids.
 * An alias is `{ category: 'alias', kind: 'id' | 'name', from, to: [id, ...] }`. For a name, `from` is its
 * `nameKey`, and several ids mean the importer chooses by class, ancestry or caster type. `legacy: true`
 * marks a legacy entry's name that became another entry in the remaster. `othersOutside: true` means a twin
 * with the same bare name is not in the bundle, so check even a single id against the character. Pure; no I/O.
 */
import { nameKey } from './critcrafter-ingest-lib.mjs'

/** Categories where Foundry adds a suffix to tell twins apart, `Tusks (Orc)`, and Pathbuilder doesn't. */
const SUFFIXED = new Set(['feat', 'classFeature', 'ancestryFeature', 'heritage', 'spell', 'action', 'familiarAbility'])

const bareName = (category, name) => (SUFFIXED.has(category) && /^(.+) \([^()]+\)$/.exec(name)?.[1]) || null

function bareNames(entries, minted) {
  const keyOf = (category, name) => `${category}|${nameKey(name)}`
  const taken = new Set(entries.map((e) => keyOf(e.category, e.name)))
  const inBundle = new Set(entries.map((e) => e.id))
  const outside = new Set(
    minted
      .filter((d) => !inBundle.has(d.id) && bareName(d.type, d.json.name))
      .map((d) => keyOf(d.type, bareName(d.type, d.json.name))),
  )
  return entries.flatMap((e) => {
    const bare = bareName(e.category, e.name)
    if (!bare || taken.has(keyOf(e.category, bare))) return []
    return [{ from: nameKey(bare), id: e.id, othersOutside: outside.has(keyOf(e.category, bare)) }]
  })
}

/** Rows of pathbuilder-names.json: `label -> { type, name, legacy? }`. */
function displayNames(names, entries, minted) {
  const matches = (list, categoryOf, nameOf, target) =>
    list.filter((x) => categoryOf(x) === target.type && nameKey(nameOf(x)) === nameKey(target.name))
  const found = []
  const outside = []
  for (const [label, target] of Object.entries(names)) {
    const hits = matches(entries, (e) => e.category, (e) => e.name, target)
    if (!hits.length) {
      const known = matches(minted, (d) => d.type, (d) => d.json.name, target).length
      if (!known) throw new Error(`Pathbuilder name "${label}": there is no ${target.type} called "${target.name}"`)
      outside.push(label)
    }
    found.push(...hits.map((e) => ({ from: nameKey(label), id: e.id, legacy: target.legacy === true })))
  }
  return { found, outside }
}

/** Old id -> new id: renamed by Foundry (same `_id`), decided by hand, or carried from the published bundle. */
function renamedIds(entries, previousEntries, rows) {
  const current = new Set(entries.map((e) => e.id))
  const foundryKey = (e) => `${e.category}|${e.foundry?.id}`
  const byFoundryId = new Map(entries.filter((e) => e.foundry).map((e) => [foundryKey(e), e.id]))
  const renamed = new Map()
  for (const { from, to, reason } of rows) {
    if (!reason) throw new Error(`${from}: id alias without a reason`)
    if (current.has(from)) throw new Error(`${from}: id alias for an entry that is still in the bundle`)
    if (!current.has(to)) throw new Error(`${from}: id alias to ${to}, which is not in the bundle`)
    renamed.set(from, to)
  }
  const gone = []
  const successor = (id) => (current.has(id) ? id : renamed.get(id))
  for (const entry of previousEntries) {
    if (!entry.id || current.has(entry.id) || renamed.has(entry.id)) continue
    const next = byFoundryId.get(foundryKey(entry))
    if (next) renamed.set(entry.id, next)
    else gone.push(entry.id)
  }
  for (const { kind, from, to } of previousEntries) {
    if (kind !== 'id' || current.has(from) || renamed.has(from)) continue
    const next = successor(to[0])
    if (next) renamed.set(from, next)
    else gone.push(from)
  }
  return { renamed, gone: gone.sort() }
}

/**
 * @param {object} input
 * @param {object[]} input.entries the finished entries of this bundle
 * @param {object[]} input.minted every document of the packs, in the boundary or not
 * @param {Record<string, {type: string, name: string, legacy?: boolean}>} input.names Pathbuilder names
 * @param {{from: string, to: string, reason: string}[]} input.ids hand-authored id changes
 * @param {object[]} input.previousEntries everything in the published bundle's files, aliases included
 * @returns {{aliases: object[], outside: string[], gone: string[]}} aliases carry the `license` of the
 *   entries they lead to, so one name can have a row in each file set
 */
export function buildAliases({ entries, minted, names, ids, previousEntries }) {
  const licenseOf = new Map(entries.map((e) => [e.id, e.license]))
  const { found, outside } = displayNames(names, entries, minted)
  const { renamed, gone } = renamedIds(entries, previousEntries, ids)
  const pairs = [
    ...[...renamed].map(([from, id]) => ({ kind: 'id', from, id })),
    ...[...found, ...bareNames(entries, minted)].map((pair) => ({ kind: 'name', ...pair })),
  ]
  const groups = Map.groupBy(pairs, (p) => `${p.kind} ${p.from} ${licenseOf.get(p.id)}`)
  const aliases = [...groups.keys()].sort().map((key) => {
    const group = groups.get(key)
    const [{ kind, from, id }] = group
    return {
      license: licenseOf.get(id),
      alias: {
        category: 'alias',
        kind,
        from,
        to: [...new Set(group.map((p) => p.id))].sort(),
        ...(group.some((p) => p.legacy) ? { legacy: true } : {}),
        ...(group.some((p) => p.othersOutside) ? { othersOutside: true } : {}),
      },
    }
  })
  return { aliases, outside, gone }
}
