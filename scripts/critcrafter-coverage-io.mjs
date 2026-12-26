/** The committed classifications and pending lists, one file per group so that content tickets don't collide. */
import { readdir, readFile, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const COVERAGE_DIR = fileURLToPath(new URL('./critcrafter-hand-authored/coverage/', import.meta.url))

const names = async (dir, ext) => (await readdir(dir).catch((e) => { if (e.code === 'ENOENT') return []; throw e })).filter((n) => n.endsWith(ext)).sort()
const lines = async (file) => (await readFile(file, 'utf8').catch((e) => { if (e.code === 'ENOENT') return ''; throw e })).split('\n').map((l) => l.trim()).filter(Boolean)

export async function readCoverage(dir = COVERAGE_DIR) {
  const classified = []
  for (const file of await names(path.join(dir, 'classified'), '.json')) classified.push({ file, list: JSON.parse(await readFile(path.join(dir, 'classified', file), 'utf8')) })
  const pending = {}
  for (const file of await names(path.join(dir, 'pending'), '.txt')) pending[file.slice(0, -4)] = await lines(path.join(dir, 'pending', file))
  return { classified, pending, baseline: new Set(await lines(path.join(dir, 'pending-baseline.txt'))) }
}

/** Take out of the pending lists what `gone` says is no longer pending; a list with nothing left is deleted. */
export async function prunePending(gone, dir = COVERAGE_DIR) {
  let removed = 0
  for (const [group, ids] of Object.entries((await readCoverage(dir)).pending)) {
    const left = ids.filter((id) => !gone(id))
    if (left.length === ids.length) continue
    removed += ids.length - left.length
    const file = path.join(dir, 'pending', `${group}.txt`)
    if (left.length) await writeFile(file, `${left.join('\n')}\n`)
    else await unlink(file)
  }
  return removed
}
