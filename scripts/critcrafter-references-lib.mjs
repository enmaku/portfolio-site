/**
 * References between Foundry documents, for the rules bundle: which compendium a uuid names, which entry it
 * resolves to, and where references sit in an entry's `system`. Pure; no I/O.
 *
 * In the bundle every reference is a bundle entry id (`feat:toughness`) in the field where Foundry has
 * `Compendium.pf2e.feats-srd.Item.Toughness`. Text fields and descriptions keep Foundry's form.
 */
import { nameKey } from './critcrafter-ingest-lib.mjs'

/** Compendium name (Foundry's system.pf2e.json) -> pack directory, for the packs the bundle reads. */
const COMPENDIUMS = {
  actionspf2e: 'actions',
  ancestries: 'ancestries',
  ancestryfeatures: 'ancestry-features',
  backgrounds: 'backgrounds',
  classes: 'classes',
  classfeatures: 'class-features',
  conditionitems: 'conditions',
  'equipment-srd': 'equipment',
  'familiar-abilities': 'familiar-abilities',
  'feats-srd': 'feats',
  heritages: 'heritages',
  'pathfinder-monster-core': 'pathfinder-monster-core',
  'spells-srd': 'spells',
}

const EFFECT = 'temporary effect: the editor has no effect tracking, the rules text covers it'
/** Compendiums left out of the bundle on purpose. Any other unknown compendium fails the build. */
const LEFT_OUT_COMPENDIUMS = {
  'equipment-effects': EFFECT,
  'feat-effects': EFFECT,
  'other-effects': EFFECT,
  'spell-effects': EFFECT,
}

const UUID = /^Compendium\.pf2e\.([\w-]+)\.(?:Item|Actor)\.(.+)$/

/** Finds documents by uuid. Foundry writes either the item's `_id` or its name. */
export function createResolver(minted) {
  const index = new Map()
  for (const doc of minted) {
    for (const key of [doc.json.name, doc.json._id]) index.set(`${doc.pack}/${key}`, doc)
  }
  /** @returns {{ doc: object } | { leftOut: string } | null} null if the uuid names nothing */
  return (uuid) => {
    const [, compendium, key] = UUID.exec(uuid) ?? []
    if (Object.hasOwn(LEFT_OUT_COMPENDIUMS, compendium)) return { leftOut: LEFT_OUT_COMPENDIUMS[compendium] }
    const doc = index.get(`${COMPENDIUMS[compendium]}/${key}`)
    return doc ? { doc } : null
  }
}

// ---- References inside an entry -----------------------------------------------

/** Prose. References here are links to read, not grants, and may lead out of the bundle. */
const TEXT_FIELDS = new Set(['text', 'label', 'title', 'name', 'prompt', 'description'])
/** Optional fields that go on their own when what they point at is not in the bundle. */
const OPTIONAL_FIELDS = new Set(['selfEffect', 'flags'])
const REMOVED = Symbol('removed')

/**
 * A copy of `system` with every structured reference replaced by `replace(uuid, field)`. If that returns
 * null the reference goes, with the smallest thing that is meaningless without it: the choice option, rule
 * element, aura effect or granted item it belongs to.
 */
export function mapReferences(system, replace) {
  const visit = (value, field) => {
    if (typeof value === 'string') return value.startsWith('Compendium.') ? (replace(value, field) ?? REMOVED) : value
    if (Array.isArray(value)) return value.map((v) => visit(v, field)).filter((v) => v !== REMOVED)
    if (!value || typeof value !== 'object') return value
    const out = {}
    for (const [key, v] of Object.entries(value)) {
      const next = TEXT_FIELDS.has(key) ? v : visit(v, key)
      if (next !== REMOVED) out[key] = next
      else if (!OPTIONAL_FIELDS.has(key) && field !== 'items') return REMOVED
    }
    return out
  }
  const mapped = visit(system)
  if (mapped === REMOVED) throw new Error('a reference the entry can not do without is not in the bundle')
  return mapped
}

/** Fields that hold a reference in a finished entry, and nothing else. */
const REFERENCE_FIELDS = new Set(['uuid', 'itemUUID', 'suppressedFeatures'])
const ENTRY_ID = /^[a-z]+(?:[A-Z][a-z]+)*:[a-z0-9]+(?:-[a-z0-9]+)*$/

/** Structured references of a finished entry, as `[field, value]`. `{...}` fills in while playing. */
export function referencesOf(system) {
  const found = []
  const visit = (value, field, inChoices) => {
    if (typeof value === 'string') {
      const isReference = REFERENCE_FIELDS.has(field) ? !value.includes('{') : inChoices && ENTRY_ID.test(value)
      if (isReference || value.startsWith('Compendium.')) found.push([field, value])
    } else if (Array.isArray(value)) {
      value.forEach((v) => visit(v, field, inChoices))
    } else if (value && typeof value === 'object') {
      for (const [key, v] of Object.entries(value)) {
        if (TEXT_FIELDS.has(key) || key === 'predicate' || key === 'filter') continue
        visit(v, key, inChoices || key === 'choices')
      }
    }
  }
  visit(system)
  return found
}

/** Compendium links in a description, as uuids. */
export function linksIn(html) {
  return [...String(html ?? '').matchAll(/@UUID\[([^\]#]+)[^\]]*\]/g)].map((m) => m[1])
}

// ---- Choice filters -----------------------------------------------------------

/** What a filter statement says about a document: true, false, or null if it depends on the character. */
function testStatement(statement, doc) {
  if (typeof statement === 'string') {
    const [subject, key, ...rest] = statement.split(':')
    const value = rest.join(':')
    if (subject !== 'item' || value.includes('{')) return null
    const { system, type, name } = doc.json
    if (key === 'tag') return (system.traits?.otherTags ?? []).includes(value)
    if (key === 'trait') return (system.traits?.value ?? []).includes(value)
    if (key === 'slug') return nameKey(name).replaceAll(' ', '-') === value
    if (key === 'level') return system.level?.value === Number(value)
    if (key === 'type') return value === 'feature' ? doc.pack.endsWith('-features') : type === value
    return null
  }
  if (Array.isArray(statement.and)) return testAll(statement.and, doc)
  if (Array.isArray(statement.or)) return testAny(statement.or, doc)
  if (Array.isArray(statement.nor)) return negate(testAny(statement.nor, doc))
  if (statement.not) return negate(testStatement(statement.not, doc))
  for (const [op, holds] of [['lte', (a, b) => a <= b], ['gte', (a, b) => a >= b]]) {
    const [subject, limit] = statement[op] ?? []
    if (subject === 'item:level' && typeof limit === 'number') return holds(doc.json.system.level?.value, limit)
  }
  return null
}

const negate = (result) => (result === null ? null : !result)
function testAll(statements, doc) {
  const results = statements.map((s) => testStatement(s, doc))
  return results.includes(false) ? false : results.includes(null) ? null : true
}
function testAny(statements, doc) {
  const results = statements.map((s) => testStatement(s, doc))
  return results.includes(true) ? true : results.includes(null) ? null : false
}

/** Names its options one by one (by tag or slug), as opposed to asking "any level 1 magus feat". */
function isClosedList(statement) {
  if (typeof statement === 'string') return /^item:(?:tag|slug):[^{]+$/.test(statement)
  return Boolean(statement.and?.some(isClosedList) || statement.or?.every(isClosedList))
}

/**
 * Options of the closed lists in an entry's ChoiceSets, for any character. An open question ("any level 1
 * magus feat") is answered from what the bundle holds, so it brings nothing in.
 */
export function listedOptions(system, docs) {
  const lists = (system.rules ?? [])
    .filter((rule) => rule.key === 'ChoiceSet' && !Array.isArray(rule.choices) && rule.choices?.filter?.some(isClosedList))
    .map(({ choices }) => ({ itemType: choices.itemType ?? 'feat', filter: choices.filter })) // Foundry's default
  if (!lists.length) return []
  return docs.filter((doc) =>
    lists.some(({ itemType, filter }) => doc.json.type === itemType && testAll(filter, doc) !== false),
  )
}
