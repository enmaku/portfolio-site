/**
 * Pure parts of the Desktop editor's static rules bundle (ADR 0033, docs/critcrafter/runbook.md
 * "Rules bundle"). No I/O here; scripts/critcrafter-ingest.mjs reads the packs and writes the files.
 */
import { createHash } from 'node:crypto'
import {
  PACK_TYPES,
  cleanDescriptionHtml,
  mintIds,
  publicationOf,
  stableStringify,
} from './critcrafter-ingest-lib.mjs'
import { buildAliases } from './critcrafter-aliases-lib.mjs'
import { localiseRules } from './critcrafter-lang-lib.mjs'
import { selectBoundary } from './critcrafter-boundary-lib.mjs'
import { assertTags, mergeHandAuthored } from './critcrafter-hand-authored-lib.mjs'
import { referencesOf } from './critcrafter-references-lib.mjs'

/** Pack directory -> bundle category. A superset of the corpus packs, so shared entries share ids. */
export const BUNDLE_PACK_TYPES = {
  ...PACK_TYPES,
  ancestries: 'ancestry',
  'ancestry-features': 'ancestryFeature',
  classes: 'class',
  conditions: 'condition',
  'pathfinder-monster-core': 'creature',
}

/** Foundry documents shipped with an empty title. Read by hand: outside the boundary. */
const KNOWN_UNTITLED = new Set(['actions/archetype/hellbreaker/hellbreaker-strike.json'])

/** Licence tag -> its own set of files. ORC and OGL text never share a file. */
const LICENSE_DIRS = { ORC: 'orc', OGL: 'ogl' }

export const BUNDLE_FORMAT = 'critcrafter-rules-bundle'
export const BUNDLE_SCHEMA_VERSION = 1

const NO_HAND_AUTHORED = { corrections: [], tables: [] }
const NO_DECISIONS = { include: [], exclude: [], titles: [] }

const byCodePoint = (a, b) => (a < b ? -1 : a > b ? 1 : 0)
const sha256 = (text) => createHash('sha256').update(text).digest('hex')

// ---- Entries ------------------------------------------------------------------

const IMAGE = /\.(?:webp|png|jpe?g|gif|svg|avif)$/i

/** A copy without images, nested licence tags (the entry has its own) or token-only rule elements. */
function stripArt(value) {
  if (Array.isArray(value)) return value.filter((v) => v?.key !== 'TokenEffectIcon').map(stripArt)
  if (!value || typeof value !== 'object') return value
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => key !== 'img' && key !== 'publication')
      .map(([key, v]) => [key, stripArt(v)]),
  )
}

function findImage(value) {
  if (typeof value === 'string') return IMAGE.test(value) ? value : null
  if (!value || typeof value !== 'object') return null
  for (const v of Object.values(value)) {
    const hit = findImage(v)
    if (hit) return hit
  }
  return null
}

function itemSystem(json) {
  const { spell, ...system } = json.system
  delete system.description // cleaned and lifted to the entry
  if (!spell) return system
  // A wand or scroll embeds a whole copy of its spell. The spell has its own entry, so point at it.
  const rank = spell.system?.location?.heightenedLevel ?? spell.system?.level?.value ?? null
  return { ...system, spell: { name: spell.name, uuid: spell._stats?.compendiumSource ?? null, rank } }
}

const pick = (source, keys) =>
  Object.fromEntries(keys.filter((k) => source?.[k] !== undefined).map((k) => [k, source[k]]))

function strikeOf({ name, system }) {
  return {
    name,
    bonus: system.bonus?.value ?? null,
    damage: Object.values(system.damageRolls ?? {}),
    effects: system.attackEffects?.value ?? [],
    range: system.range ?? null,
    traits: system.traits?.value ?? [],
  }
}

/** Statistics only, by allowlist: a creature's notes, blurb and ability prose never reach the bundle. */
function creatureSystem({ system, items = [] }) {
  return {
    ...pick(system, ['abilities', 'attributes', 'perception', 'saves', 'skills', 'traits']),
    details: pick(system.details, ['level', 'languages']),
    strikes: items.filter((i) => i.type === 'melee').map(strikeOf),
  }
}

/** The `system` of an entry, with references still as Foundry writes them. */
const systemOf = (lang) => ({ id, type, json }) => stripArt(type === 'creature' ? creatureSystem(json) : localiseRules(itemSystem(json), lang, id))

function toEntry({ id, type, json }, system) {
  const pub = publicationOf(json)
  assertTags(id, pub)
  return {
    id,
    category: type,
    name: json.name,
    foundry: { type: json.type, id: json._id },
    license: pub.license,
    remaster: pub.remaster,
    title: pub.title,
    description: type === 'creature' ? '' : cleanDescriptionHtml(json.system.description?.value ?? ''),
    system,
  }
}

function assertNoArt(entry) {
  const image = findImage(entry)
  if (image) throw new Error(`${entry.id}: image left in the bundle (${image})`)
}

/** Corrections and tables come after the boundary is settled, so their references are checked here. */
function assertReferences(entries) {
  const ids = new Set(entries.map((e) => e.id))
  for (const entry of entries) {
    for (const [field, value] of referencesOf(entry)) {
      if (!ids.has(value)) throw new Error(`${entry.id}: dangling reference to ${value} in ${field}`)
    }
  }
}

/** Entries per category, book and licence. */
function countEntries(entries) {
  const groups = Map.groupBy(entries, (e) => JSON.stringify([e.category, e.title, e.license]))
  return [...groups.keys()].sort(byCodePoint).map((key) => {
    const [category, title, license] = JSON.parse(key)
    return { category, title, license, entries: groups.get(key).length }
  })
}

/** Fills in book titles Foundry shipped empty, for documents the boundary needs. Other tags stay as shipped. */
function supplyTitles(docs, titles) {
  const byPath = new Map(docs.map((d) => [d.relPath, d]))
  const supplied = new Map()
  for (const { path, title, reason } of titles) {
    const doc = byPath.get(path)
    const publication = doc?.json.system.publication
    if (!publication || publication.title) throw new Error(`${path}: supplied title, but no untitled document there`)
    if (!title || !reason) throw new Error(`${path}: supplied title without a title or a reason`)
    supplied.set(doc, {
      ...doc,
      json: { ...doc.json, system: { ...doc.json.system, publication: { ...publication, title } } },
    })
  }
  return docs.map((d) => supplied.get(d) ?? d)
}

/** Every document of the bundle's packs, minted, or an error naming the ones without a title. */
function mintBundleDocs(docs, titles) {
  const inBundlePacks = supplyTitles(docs.filter((d) => BUNDLE_PACK_TYPES[d.pack]), titles)
  const { minted, untagged } = mintIds(inBundlePacks, BUNDLE_PACK_TYPES)
  const unknown = untagged.map((d) => d.relPath ?? `${d.pack}/${d.slug}`).filter((p) => !KNOWN_UNTITLED.has(p))
  if (unknown.length) throw new Error(`Missing title tag, so not known to be in or out: ${unknown.join(', ')}`)
  return minted
}

// ---- Files and manifest -------------------------------------------------------

/** One licence and one category per file; no date or commit inside, so equal content keeps its name. */
function categoryFile(license, category, entries) {
  const lines = entries.map(stableStringify).join(',\n')
  const header = `"license":${JSON.stringify(license)},"category":${JSON.stringify(category)}`
  const content = `{${header},"entries":[\n${lines}\n]}\n`
  const hash = sha256(content)
  return {
    path: `${LICENSE_DIRS[license]}/${category}.${hash.slice(0, 16)}.json`,
    license,
    category,
    entries: entries.length,
    bytes: Buffer.byteLength(content),
    sha256: hash,
    content,
  }
}

function buildManifest(files, sha, previous) {
  const listed = files.map((file) => pick(file, ['path', 'license', 'category', 'entries', 'bytes', 'sha256']))
  const contentHash = sha256(listed.map((f) => f.path).join('\n')).slice(0, 12)
  const unchanged = previous?.bundle === `${previous?.version}-${contentHash}`
  const version = unchanged ? previous.version : (previous?.version ?? 0) + 1
  return {
    format: BUNDLE_FORMAT,
    schemaVersion: BUNDLE_SCHEMA_VERSION,
    bundle: `${version}-${contentHash}`,
    version,
    foundry: { repo: 'foundryvtt/pf2e', sha },
    files: listed,
  }
}

/**
 * @param {object} input
 * @param {{pack: string, slug: string, relPath?: string, json: object}[]} input.docs every document of the
 *   bundle's packs, boundary or not (ids depend on all of them)
 * @param {string} input.sha the pinned Foundry commit
 * @param {{corrections: object[], tables: object[], names?: object, ids?: object[]}} [input.handAuthored]
 *   corrections and tables, merged in after the packs, and the hand-authored part of the alias table
 * @param {{include: object[], exclude: object[], titles?: object[]}} [input.boundary] decisions about
 *   single entries (format in critcrafter-hand-authored/README.md)
 * @param {object | null} [input.previous] the published manifest: its version is kept if nothing changed
 * @param {object[]} [input.previousEntries] all rows of the published files: renamed ids become aliases
 */
export function buildRulesBundle({
  docs,
  sha,
  handAuthored = NO_HAND_AUTHORED,
  boundary: decisions = NO_DECISIONS,
  previous = null,
  previousEntries = [],
  lang = [],
}) {
  const minted = mintBundleDocs(docs, decisions.titles ?? [])
  const boundary = selectBoundary(minted, systemOf(lang), decisions)
  const packEntries = boundary.selected.map((doc) => toEntry(doc, boundary.linkedSystemOf(doc)))
  const entries = mergeHandAuthored(packEntries, handAuthored).sort((a, b) => byCodePoint(a.id, b.id))
  entries.forEach(assertNoArt)
  assertReferences(entries)
  const { names = {}, ids = [] } = handAuthored
  const { aliases, outside, gone } = buildAliases({ entries, minted, names, ids, previousEntries })
  const rows = [
    ...entries.map((entry) => ({ license: entry.license, category: entry.category, row: entry })),
    ...aliases.map(({ license, alias }) => ({ license, category: 'alias', row: alias })),
  ]
  const groups = Map.groupBy(rows, (r) => `${LICENSE_DIRS[r.license]}/${r.category}`)
  const files = [...groups.keys()]
    .sort(byCodePoint)
    .map((key) => groups.get(key))
    .map((list) => categoryFile(list[0].license, list[0].category, list.map((r) => r.row)))
  return {
    files,
    manifest: buildManifest(files, sha, previous),
    report: { ...boundary.report(), counts: countEntries(entries), namesOutside: outside, gone },
  }
}
