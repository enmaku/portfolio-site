// #797: a Pathbuilder character by id, link or file, turned into a CritCrafter document. Nothing of the export is kept.
import { openSession } from '../../engine/index.js'
import { fetchPathbuilderBody } from '../../viewer/loadSheet.js'
import { parsePathbuilderId } from '../../viewer/pathbuilderId.js'
import { DAMAGED, SHARE_COPY } from '../library/files.js'

const isShareLink = (text) => /pathbuilder2e\.com\/.*[?&]build=/i.test(text)

/** What was typed as an id: `{ id }`, or `{ problem }`. */
export function readId(text) {
  if (isShareLink(text)) return { problem: SHARE_COPY }
  const id = parsePathbuilderId(text)
  return id ? { id } : { problem: "That isn't a Pathbuilder id or link." }
}

/** The export behind an id, fetched by the browser (Pathbuilder turns servers away): `{ json }`, or `{ problem }`. */
export async function fetchExport(id, fetchImpl = (...args) => fetch(...args)) {
  const got = await fetchPathbuilderBody(id, fetchImpl)
  if (got.ok) return { json: JSON.parse(got.body) }
  return {
    problem: {
      'not-found': `Pathbuilder has no character with id ${id}. In Pathbuilder, use Export JSON to get one.`,
      network: "Couldn't reach Pathbuilder. Try again, or import its JSON file.",
      unavailable: "Pathbuilder didn't answer. Try again, or import its JSON file.",
    }[got.failure.state],
  }
}

/** The export as a new character: `{ name, document }`, or `{ problem }` when it can't be read. */
export function readExport(json, bundle, { now = new Date().toISOString(), id = crypto.randomUUID() } = {}) {
  try {
    const name = String(json.build.name || '').trim() || 'Unnamed character'
    const session = openSession({ bundle, pathbuilder: json, now })
    return { name, document: session.write({ id, name, now }) }
  } catch (error) {
    console.error(error)
    return { problem: DAMAGED }
  }
}

/** The saved character this one was already imported as: by Pathbuilder id, or for a file, which has none, by name. */
export const importedAs = (chars, { pathbuilderId, name }) => chars.find((c) => (pathbuilderId ? c.pathbuilderId === pathbuilderId : c.name === name)) || null
