/**
 * The hand-authored layer of the rules bundle: cited, licence-tagged corrections and tables from
 * scripts/critcrafter-hand-authored/ (format in its README), merged into the bundle at build time.
 * Everything here throws on data that doesn't fit, naming the entry: a correction must be read again
 * when the pinned Foundry data moves under it.
 */
import { isDeepStrictEqual } from 'node:util'

const LICENSES = new Set(['ORC', 'OGL'])
/** Tags are carried as shipped, so a correction can't reach them. */
const CORRECTABLE = /^\/(?:name|description|system)(?:\/|$)/

export function assertTags(id, tags) {
  if (!LICENSES.has(tags?.license)) {
    throw new Error(`${id}: missing or unknown license tag (${JSON.stringify(tags?.license)})`)
  }
  if (typeof tags.remaster !== 'boolean') throw new Error(`${id}: missing remaster tag`)
  if (typeof tags.title !== 'string' || !tags.title.trim()) throw new Error(`${id}: missing title tag`)
}

export function assertCited(item) {
  assertTags(item.id, item)
  if (typeof item.source !== 'string' || !item.source.trim()) {
    throw new Error(`${item.id}: hand-authored data without a source`)
  }
}

/** Applies one change in place. `from` + `to` replaces, `from` alone removes, `to` alone adds. */
function applyChange(entry, change) {
  const { path } = change
  const fail = (why) => {
    throw new Error(`${entry.id}: correction of ${path} ${why}`)
  }
  if (!CORRECTABLE.test(path ?? '')) fail('is not allowed: only /name, /description and /system can change')
  const hasFrom = 'from' in change
  const hasTo = 'to' in change
  if (!hasFrom && !hasTo) fail('has neither from nor to')

  const keys = path.slice(1).split('/').map((k) => k.replace(/~1/g, '/').replace(/~0/g, '~'))
  const last = keys.pop()
  const parent = keys.reduce((node, key) => (node && Object.hasOwn(node, key) ? node[key] : undefined), entry)
  if (!parent || typeof parent !== 'object') fail('points at nothing')

  if (!hasFrom) {
    if (Array.isArray(parent)) {
      if (last !== '-') fail('must end in /- to add to a list')
      parent.push(change.to)
    } else {
      if (Object.hasOwn(parent, last)) fail('adds a value that is already there')
      parent[last] = change.to
    }
    return
  }
  const current = Object.hasOwn(parent, last) ? parent[last] : undefined
  if (!isDeepStrictEqual(current, change.from)) {
    fail(`expected ${JSON.stringify(change.from)} but the pinned data has ${JSON.stringify(current)}`)
  }
  if (hasTo) parent[last] = change.to
  else if (Array.isArray(parent)) parent.splice(Number(last), 1)
  else delete parent[last]
}

function applyCorrection(entry, correction) {
  if (correction.license !== entry.license) {
    throw new Error(`${entry.id}: ${correction.license} correction of an ${entry.license} entry mixes licences`)
  }
  if (!correction.reason) throw new Error(`${entry.id}: correction without a reason`)
  if (!correction.changes?.length) throw new Error(`${entry.id}: correction without changes`)
  const next = structuredClone(entry)
  for (const change of correction.changes) applyChange(next, structuredClone(change))
  next.corrections = [
    ...(entry.corrections ?? []),
    { source: correction.source, reason: correction.reason },
  ]
  return next
}

/**
 * @param {object[]} entries bundle entries built from the packs
 * @param {{corrections: object[], tables: object[]}} handAuthored
 * @returns {object[]} new list: corrected entries plus one entry per table
 */
export function mergeHandAuthored(entries, { corrections, tables }) {
  const byId = new Map(entries.map((e) => [e.id, e]))
  for (const correction of corrections) {
    assertCited(correction)
    const entry = byId.get(correction.id)
    if (!entry) throw new Error(`${correction.id}: correction of an entry that is not in the bundle`)
    byId.set(entry.id, applyCorrection(entry, correction))
  }
  for (const table of tables) {
    assertCited(table)
    if (!/^table:[a-z0-9]+(?:-[a-z0-9]+)*$/.test(table.id)) {
      throw new Error(`${table.id}: a hand-authored table's id must be table:<slug>`)
    }
    if (byId.has(table.id)) throw new Error(`${table.id}: hand-authored twice`)
    byId.set(table.id, { ...table, category: 'table' })
  }
  return [...byId.values()]
}
