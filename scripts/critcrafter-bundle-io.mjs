/** Disk side of the rules bundle: reads the hand-authored layer, reads and writes bundle folders. */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'))
const readJsonIfAny = (file, fallback) => (existsSync(file) ? readJson(file) : fallback)

/** Pathbuilder display name -> entry. The corpus uses it too. */
export const PATHBUILDER_NAMES = 'pathbuilder-names.json'

function readJsonDir(dir) {
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => readJson(path.join(dir, f)))
}

/**
 * `corrections/*.json` each hold a list of corrections; `tables/*.json` each hold one table. `boundary.json`
 * holds decisions about single entries; `pathbuilder-names.json` and `renamed-ids.json` feed the alias table. `attributions.json`
 * and `ogl-1.0a.txt` feed the licence notices.
 */
export function readHandAuthored(dir) {
  if (!existsSync(dir)) throw new Error(`No hand-authored folder at ${dir}`)
  return {
    corrections: readJsonDir(path.join(dir, 'corrections')).flat(),
    tables: readJsonDir(path.join(dir, 'tables')),
    boundary: readJsonIfAny(path.join(dir, 'boundary.json'), undefined),
    names: readJsonIfAny(path.join(dir, PATHBUILDER_NAMES), {}),
    ids: readJsonIfAny(path.join(dir, 'renamed-ids.json'), []),
    settingNames: readJsonIfAny(path.join(dir, 'setting-names.json'), { names: [], review: {} }),
    attributions: readJson(path.join(dir, 'attributions.json')),
    oglText: readFileSync(path.join(dir, 'ogl-1.0a.txt'), 'utf8'),
  }
}

/** The manifest of a bundle folder, or null if there is none yet. */
export function readManifest(dir) {
  return readJsonIfAny(path.join(dir, 'manifest.json'), null)
}

/** Every row of a bundle folder's files. */
export function readEntries(dir) {
  return (readManifest(dir)?.files ?? []).flatMap((file) => readJson(path.join(dir, file.path)).entries)
}

/** The licence notices, beside the files they cover. */
export function writeNotices(dir, notices) {
  for (const { path: rel, content } of notices) {
    const target = path.join(dir, rel)
    mkdirSync(path.dirname(target), { recursive: true })
    writeFileSync(target, content)
  }
}

/** Category files first, then the manifest, then the files only the old manifest listed. */
export function writeBundle(dir, { files, manifest }) {
  const old = readManifest(dir)
  for (const file of files) {
    const target = path.join(dir, file.path)
    mkdirSync(path.dirname(target), { recursive: true })
    writeFileSync(target, file.content)
  }
  mkdirSync(dir, { recursive: true })
  writeFileSync(path.join(dir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`)
  const current = new Set(files.map((f) => f.path))
  for (const { path: stale } of old?.files ?? []) {
    if (!current.has(stale)) rmSync(path.join(dir, stale), { force: true })
  }
}
