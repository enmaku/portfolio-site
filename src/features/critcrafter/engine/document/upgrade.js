// A character saved on an older rules bundle (#702): ids are moved through the bundle's aliases and names brought up to date, and what
// that and the new rules changed is told. Numbers are compared with the document's snapshot only when the snapshot is fresh.
import { isFresh } from './index.js'

/** The order of a bundle stamp, "<version>-<hash>": higher is newer. 0 for none. */
export const bundleVersion = (stamp) => Number.parseInt(stamp, 10) || 0

/** Whether a document was saved on another bundle that isn't a newer one. */
export const isOutdated = (document, book) => !!document?.choices && document.rules?.bundle !== book.bundle && bundleVersion(document.rules?.bundle) <= book.version

/** @returns {{ document: object, renamed: { from: string, to: string }[] }} a copy of the document in the book's ids and names */
export function moveDocument(document, book) {
  const renamed = new Map()
  const newId = (id) => (!book.byId.has(id) && book.moved.get(id)) || id
  function move(value) {
    if (typeof value === 'string') return newId(value)
    if (Array.isArray(value)) return value.map(move)
    if (!value || typeof value !== 'object') return value
    const out = Object.fromEntries(Object.entries(value).map(([k, x]) => [k, move(x)]))
    const entry = typeof out.id === 'string' && typeof out.name === 'string' && book.get(out.id)
    if (entry && entry.name !== out.name) {
      renamed.set(`${out.name}\n${entry.name}`, { from: out.name, to: entry.name })
      out.name = entry.name
    }
    return out
  }
  return { document: { ...document, choices: move(document.choices) }, renamed: [...renamed.values()] }
}

const shown = (stat) => (stat ? [stat.dice, stat.value].filter((x) => x !== undefined).join(' / ') : '—')

/** Every stat of the old snapshot or the new one that reads differently: [{ key, label, from, to }]. */
function changedNumbers(before, after) {
  return [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .map((key) => ({ key, label: (after[key] || before[key]).label, from: shown(before[key]), to: shown(after[key]) }))
    .filter((n) => n.from !== n.to)
}

/**
 * @param {object} old the document as it was saved
 * @param {{ from?: string, to: string }} stamps
 * @returns {{ from, to, renamed, numbers: object[]|null, unresolved: string[] }} `numbers` is null when they can't be compared
 */
export function upgradeReport(old, renamed, session, now) {
  const before = isFresh(old) && old.computed.sheet?.stats
  return {
    from: old.rules?.bundle, to: session.view.book.bundle, renamed,
    numbers: before ? changedNumbers(before, session.write({ now }).computed.sheet.stats) : null,
    unresolved: [...new Set(session.view.unresolved.map((x) => x.name))],
  }
}
