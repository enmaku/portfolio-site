/** The committed hand classifications, one file per group so that content tickets don't collide. */
import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const COVERAGE_DIR = fileURLToPath(new URL('./critcrafter-hand-authored/coverage/', import.meta.url))

const names = async (dir, ext) => (await readdir(dir).catch((e) => { if (e.code === 'ENOENT') return []; throw e })).filter((n) => n.endsWith(ext)).sort()

export async function readCoverage(dir = COVERAGE_DIR) {
  const classified = []
  for (const file of await names(path.join(dir, 'classified'), '.json')) classified.push({ file, list: JSON.parse(await readFile(path.join(dir, 'classified', file), 'utf8')) })
  return { classified }
}
