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
import { assertTags, mergeHandAuthored } from './critcrafter-hand-authored-lib.mjs'

/** Pack directory -> bundle category. A superset of the corpus packs, so shared entries share ids. */
export const BUNDLE_PACK_TYPES = {
  ...PACK_TYPES,
  ancestries: 'ancestry',
  'ancestry-features': 'ancestryFeature',
  classes: 'class',
  conditions: 'condition',
  'pathfinder-monster-core': 'creature',
}

export const BOUNDARY_TITLES = new Set([
  'Pathfinder Player Core',
  'Pathfinder Player Core 2',
  'Pathfinder GM Core',
  'Pathfinder Monster Core',
])

/** Foundry documents shipped with an empty title. Read by hand: none is from a boundary book. */
const KNOWN_UNTITLED = new Set([
  'actions/archetype/hellbreaker/hellbreaker-strike.json',
  'class-features/runesmith/assured-runic-crafter.json',
])

/** Licence tag -> its own set of files. ORC and OGL text never share a file. */
const LICENSE_DIRS = { ORC: 'orc', OGL: 'ogl' }

export const BUNDLE_FORMAT = 'critcrafter-rules-bundle'
export const BUNDLE_SCHEMA_VERSION = 1

const NO_HAND_AUTHORED = { corrections: [], tables: [] }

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

function toEntry({ id, type, json }) {
  const pub = publicationOf(json)
  assertTags(id, pub)
  const isCreature = type === 'creature'
  return {
    id,
    category: type,
    name: json.name,
    foundry: { type: json.type, id: json._id },
    license: pub.license,
    remaster: pub.remaster,
    title: pub.title,
    description: isCreature ? '' : cleanDescriptionHtml(json.system.description?.value ?? ''),
    system: stripArt(isCreature ? creatureSystem(json) : itemSystem(json)),
  }
}

function assertNoArt(entry) {
  const image = findImage(entry)
  if (image) throw new Error(`${entry.id}: image left in the bundle (${image})`)
}

/** Every document of the bundle's packs, minted, or an error naming the ones without a title. */
function mintBundleDocs(docs) {
  const inBundlePacks = docs.filter((d) => BUNDLE_PACK_TYPES[d.pack])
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
 * @param {{corrections: object[], tables: object[]}} [input.handAuthored] merged in after the packs
 * @param {object | null} [input.previous] the published manifest: its version is kept if nothing changed
 */
export function buildRulesBundle({ docs, sha, handAuthored = NO_HAND_AUTHORED, previous = null }) {
  const packEntries = mintBundleDocs(docs)
    .filter((doc) => BOUNDARY_TITLES.has(publicationOf(doc.json).title))
    .map(toEntry)
  const entries = mergeHandAuthored(packEntries, handAuthored).sort((a, b) => byCodePoint(a.id, b.id))
  entries.forEach(assertNoArt)
  const groups = Map.groupBy(entries, (e) => `${LICENSE_DIRS[e.license]}/${e.category}`)
  const files = [...groups.keys()]
    .sort(byCodePoint)
    .map((key) => groups.get(key))
    .map((list) => categoryFile(list[0].license, list[0].category, list))
  return { files, manifest: buildManifest(files, sha, previous) }
}
