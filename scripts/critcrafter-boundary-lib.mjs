/**
 * Which documents of the bundle's packs are in the Desktop editor's content boundary (spec #714, #665, #706):
 * the core books, every remastered class and ancestry with what belongs to them, and whatever those reach.
 * Pure; the decisions about single entries are in critcrafter-hand-authored/boundary.json.
 */
import { publicationOf } from './critcrafter-ingest-lib.mjs'
import { createResolver, linksIn, listedOptions, mapReferences } from './critcrafter-references-lib.mjs'

export const CORE_TITLES = new Set([
  'Pathfinder Player Core',
  'Pathfinder Player Core 2',
  'Pathfinder GM Core',
  'Pathfinder Monster Core',
])

const isCore = (doc) => CORE_TITLES.has(publicationOf(doc.json).title)
const isRemastered = (doc) => publicationOf(doc.json).remaster === true
const traitsOf = (doc) => doc.json.system.traits?.value ?? []
const foldersOf = (doc) => String(doc.relPath ?? doc.pack).split('/').slice(0, -1)

/** The archetype a feat belongs to, by its folder: `feats/archetype/<archetype>/...`. */
function archetypeOf(doc) {
  const [pack, kind, archetype] = foldersOf(doc)
  return pack === 'feats' && kind === 'archetype' ? archetype : null
}

function boundaryGroups(minted) {
  const slugs = (type, wanted) => new Set(minted.filter((d) => d.type === type && wanted(d)).map((d) => d.slug))
  const isVersatile = (d) => isRemastered(d) && !d.json.system.ancestry
  return {
    classes: slugs('class', isRemastered),
    ancestries: slugs('ancestry', isRemastered),
    versatileHeritages: slugs('heritage', isVersatile),
  }
}

/** Belongs to a remastered class or ancestry, by Foundry's own traits, links and folders. */
function belongs(doc, { classes, ancestries, versatileHeritages }) {
  const [, kind, folder] = foldersOf(doc)
  const hasTrait = (group) => traitsOf(doc).some((t) => group.has(t))
  switch (doc.type) {
    case 'class':
      return classes.has(doc.slug)
    case 'ancestry':
      return ancestries.has(doc.slug)
    case 'classFeature':
      return hasTrait(classes) || classes.has(kind)
    case 'spell':
      return hasTrait(classes) // focus spells, hexes and psi cantrips; no general spell has a class trait
    case 'heritage':
      return doc.json.system.ancestry ? ancestries.has(doc.json.system.ancestry.slug) : versatileHeritages.has(doc.slug)
    case 'feat':
      if (kind === 'class') return hasTrait(classes)
      if (kind === 'archetype') return classes.has(folder)
      if (kind !== 'ancestry') return false
      return (
        folder === 'shared-ancestry-feats' ||
        [ancestries, versatileHeritages].some((g) => hasTrait(g) || foldersOf(doc).some((f) => g.has(f)))
      )
    default:
      return false
  }
}

/** Entries that hand a character spells and activities in their text, with no rule element for it. */
const GIVES_IN_TEXT = new Set(['class', 'classFeature', 'ancestry', 'ancestryFeature', 'heritage', 'feat'])
const GIVEN_IN_TEXT = new Set(['spell', 'action'])

function readDecisions(minted, { include, exclude }) {
  const known = new Set(minted.map((d) => d.id))
  for (const { id, reason } of [...include, ...exclude]) {
    if (!known.has(id)) throw new Error(`${id}: boundary decision about an entry that is not in the packs`)
    if (!reason) throw new Error(`${id}: boundary decision without a reason`)
  }
  return { included: new Set(include.map((d) => d.id)), excluded: new Map(exclude.map((d) => [d.id, d.reason])) }
}

/**
 * @param {object[]} minted every document of the bundle's packs, with its id
 * @param {(doc: object) => object} systemOf the `system` the bundle would carry for a document
 * @param {{include: {id: string, reason: string}[], exclude: {id: string, reason: string}[]}} decisions
 */
export function selectBoundary(minted, systemOf, decisions) {
  const groups = boundaryGroups(minted)
  const { included, excluded } = readDecisions(minted, decisions)
  const resolve = createResolver(minted)
  const selected = new Set()
  const reached = []
  const removed = []

  const excludedBecause = (doc) => {
    if (excluded.has(doc.id)) return excluded.get(doc.id)
    if (isCore(doc) || included.has(doc.id)) return null
    if ((doc.json.system.traits?.otherTags ?? []).includes('class-archetype')) return 'class archetype outside the core books'
    const archetype = archetypeOf(doc)
    return archetype && !groups.classes.has(archetype) ? 'archetype outside the core books that is not multiclass' : null
  }
  const queue = []
  const select = (doc, from, via) => {
    if (selected.has(doc) || excludedBecause(doc)) return
    selected.add(doc)
    queue.push(doc)
    if (from) reached.push({ id: doc.id, from: from.id, via })
  }

  for (const doc of minted) {
    if (isCore(doc) || included.has(doc.id) || (isRemastered(doc) && belongs(doc, groups))) select(doc)
  }
  for (const doc of queue) {
    const system = systemOf(doc)
    mapReferences(system, (uuid, field) => {
      const target = resolve(uuid)
      if (!target) throw new Error(`${doc.id}: dangling reference to ${uuid}`)
      if (target.doc && field !== 'suppressedFeatures') select(target.doc, doc, 'grant')
      return uuid
    })
    for (const option of listedOptions(system, minted)) select(option, doc, 'choice')
    if (!GIVES_IN_TEXT.has(doc.type)) continue
    for (const uuid of linksIn(doc.json.system.description?.value)) {
      const target = resolve(uuid)?.doc
      if (GIVEN_IN_TEXT.has(target?.type)) select(target, doc, 'text')
    }
  }

  /** The entry's system with bundle ids for references, and without the ones that lead out of the bundle. */
  const linkedSystemOf = (doc) =>
    mapReferences(systemOf(doc), (uuid, field) => {
      const target = resolve(uuid)
      if (selected.has(target.doc)) return target.doc.id
      const reason =
        target.leftOut ??
        excludedBecause(target.doc) ??
        (field === 'suppressedFeatures' ? 'suppresses a feature that is not in the bundle' : null)
      if (!reason) throw new Error(`${doc.id}: dangling reference to ${uuid}`)
      removed.push({ from: doc.id, to: target.doc?.id ?? uuid, reason })
      return null
    })

  const byIds = (a, b) => (`${a.from} ${a.to}` < `${b.from} ${b.to}` ? -1 : 1)
  const multiclass = {}
  for (const doc of selected) {
    const archetype = archetypeOf(doc)
    if (groups.classes.has(archetype)) multiclass[archetype] = (multiclass[archetype] ?? 0) + 1
  }
  return {
    selected: [...selected],
    linkedSystemOf,
    report: () => ({
      classes: [...groups.classes].sort(),
      ancestries: [...groups.ancestries].sort(),
      multiclass,
      reached,
      removed: removed.sort(byIds),
    }),
  }
}
