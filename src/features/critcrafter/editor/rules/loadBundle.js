// Downloads the rules bundle. The manifest names every file by its content, and the bundle is put together from one
// manifest only, so two releases can't mix. Files already in the cache are not downloaded.
import { assembleBundle, checkManifest, isListedFile } from './bundle.js'

/** A listed file the site no longer has, or whose content is not what the manifest promised. */
class WrongFile extends Error {}

/** A site that keeps changing under us is a problem to report, not one to chase forever. */
const MAX_RESTARTS = 3

async function sha256(bytes) {
  // Only secure pages have crypto.subtle; a dev server opened by IP address does not.
  if (!globalThis.crypto?.subtle) return null
  const hash = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('')
}

/** The published manifest as it is now, unchecked: a newer release may be in a shape this code can't read. */
export async function fetchManifest(base, fetch) {
  const response = await fetch(`${base}manifest.json`, { cache: 'no-cache' })
  if (!response.ok) throw new Error(`Rules manifest: HTTP ${response.status}`)
  return response.json()
}

async function readBody(response, onBytes) {
  const chunks = []
  const reader = response.body.getReader()
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return new Blob(chunks).arrayBuffer()
    chunks.push(value)
    onBytes(value.length)
  }
}

function parseListed(file, text) {
  try {
    const content = JSON.parse(text)
    return isListedFile(file, content) ? content : null
  } catch {
    return null
  }
}

/**
 * @param {object} deps
 * @param {string} deps.base folder of the published bundle, ending in a slash
 * @param {typeof fetch} deps.fetch
 * @param {{ read(paths: string[]): Promise<Map<string, string>>, write(path: string, text: string): Promise<void>, keepOnly(paths: string[]): Promise<void> }} deps.cache
 *   the browser's copy. A cache that fails only costs a download.
 * @returns {(onProgress?: (p: { done: number, total: number }) => void) => Promise<import('./bundle.js').RulesBundle>}
 *   Progress is in bytes and is only reported when something has to be downloaded. Call it again after a failure: files that
 *   did arrive are kept.
 */
export function createRulesLoader({ base, fetch, cache }) {
  const held = new Map() // path -> parsed content, until a load succeeds

  const getManifest = async () => checkManifest(await fetchManifest(base, fetch))

  async function takeFromCache(files) {
    const texts = await cache.read(files.map((f) => f.path)).catch(() => new Map())
    for (const file of files) {
      const content = texts.has(file.path) && parseListed(file, texts.get(file.path))
      if (content) held.set(file.path, content)
    }
  }

  async function download(file, onBytes) {
    const response = await fetch(base + file.path, { cache: 'no-store' }) // the copy we keep is the one in IndexedDB
    if (response.status === 404) throw new WrongFile(`${file.path} is gone`)
    if (!response.ok) throw new Error(`${file.path}: HTTP ${response.status}`)
    const bytes = await readBody(response, onBytes)
    const hash = await sha256(bytes)
    const text = new TextDecoder().decode(bytes)
    const content = (hash === null || hash === file.sha256) && parseListed(file, text)
    if (!content) throw new WrongFile(`${file.path} is not the file the manifest lists`)
    held.set(file.path, content)
    await cache.write(file.path, text).catch(() => {})
  }

  /** Gets everything the manifest lists into `held`. Every download is seen through, so a retry has less to do. */
  async function fill(manifest, onProgress) {
    const missing = () => manifest.files.filter((f) => !held.has(f.path))
    await takeFromCache(missing())
    const files = missing()
    if (!files.length) return
    const total = files.reduce((sum, f) => sum + f.bytes, 0)
    let done = 0
    const onBytes = (n) => { done += n; onProgress({ done: Math.min(done, total), total }) }
    onBytes(0)
    const results = await Promise.allSettled(files.map((f) => download(f, onBytes)))
    const errors = results.filter((r) => r.status === 'rejected').map((r) => r.reason)
    if (errors.length) throw errors.find((e) => e instanceof WrongFile) ?? errors[0]
  }

  return async function load(onProgress = () => {}) {
    let manifest = await getManifest()
    for (let restarts = 0; ; restarts++) {
      try {
        await fill(manifest, onProgress)
        break
      } catch (error) {
        if (!(error instanceof WrongFile) || restarts === MAX_RESTARTS) throw error
        // A release may have replaced the files. If so, start over on the new manifest; files both releases share are kept.
        const latest = await getManifest()
        if (latest.bundle === manifest.bundle) throw error
        manifest = latest
      }
    }
    const rules = assembleBundle(manifest, (path) => held.get(path))
    held.clear()
    await cache.keepOnly(manifest.files.map((f) => f.path)).catch(() => {})
    return rules
  }
}
