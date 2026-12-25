// For Node only (tests and scripts): the published bundle, in the same shape the browser loads. Never import it from the app.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { assembleBundle } from './bundle.js'

export const PUBLISHED_RULES_DIR = fileURLToPath(new URL('../../../../../public/critcrafter/rules', import.meta.url))

const readJson = (dir, file) => JSON.parse(readFileSync(path.join(dir, file), 'utf8'))

export const readPublishedManifest = (dir = PUBLISHED_RULES_DIR) => readJson(dir, 'manifest.json')

/** @returns {import('./bundle.js').RulesBundle} */
export function loadBundleFromDisk(dir = PUBLISHED_RULES_DIR) {
  return assembleBundle(readPublishedManifest(dir), (file) => readJson(dir, file))
}
