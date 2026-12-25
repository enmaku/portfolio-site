// The rules bundle as the editor holds it. Pure, so the browser and Node build the same thing from the same files.

const FORMAT = 'critcrafter-rules-bundle'
/** The newest bundle schema this code reads. */
const SCHEMA_VERSION = 1

/**
 * @typedef {object} RulesBundle plain data: no Vue, no classes, safe to clone. Treat it as read-only.
 * @property {string} bundle the stamp for a character's `rules.bundle`, "<version>-<hash>"
 * @property {number} version orders bundles: higher is newer
 * @property {{ repo: string, sha: string }} foundry where the pack data came from
 * @property {object[]} entries every entry of every category and licence, sorted by `id`
 * @property {object[]} aliases rows `{ kind: 'id' | 'name', from, to: [ids], legacy?, othersOutside? }`; they have no `id`
 */

/** Throws unless this code can read the bundle the manifest describes. */
export function checkManifest(manifest) {
  if (manifest?.format !== FORMAT || !Array.isArray(manifest.files)) throw new Error('This is not a rules bundle manifest')
  if (manifest.schemaVersion > SCHEMA_VERSION) {
    throw Object.assign(new Error(`Rules bundle schema ${manifest.schemaVersion} is newer than this editor`), { code: 'newer-schema' })
  }
  return manifest
}

/** Is this parsed content the file the manifest lists? Its hash is the loader's business. */
export const isListedFile = (file, content) =>
  content?.license === file.license && content.category === file.category && content.entries?.length === file.entries

const byId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)

/**
 * @param {object} manifest
 * @param {(path: string) => { license: string, category: string, entries: object[] }} contentOf the parsed file at a listed path
 * @returns {RulesBundle}
 */
export function assembleBundle(manifest, contentOf) {
  checkManifest(manifest)
  const entries = []
  const aliases = []
  for (const file of manifest.files) {
    const content = contentOf(file.path)
    if (!isListedFile(file, content)) throw new Error(`${file.path} is not the file the manifest lists`)
    const list = file.category === 'alias' ? aliases : entries
    for (const row of content.entries) list.push(row)
  }
  return { bundle: manifest.bundle, version: manifest.version, foundry: manifest.foundry, entries: entries.sort(byId), aliases }
}
