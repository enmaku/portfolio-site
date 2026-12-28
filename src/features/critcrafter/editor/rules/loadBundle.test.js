// The loader against a static host that can change release, lose files or drop the connection.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createRulesLoader } from './loadBundle.js'

const BASE = 'https://site.test/critcrafter/rules/'

/** A release: category -> names of its entries. Paths carry a content hash, as the real ones do. */
function release(version, categories) {
  const files = {}
  const listed = Object.entries(categories).map(([category, names]) => {
    const text = JSON.stringify({ license: 'ORC', category, entries: names.map((n) => ({ id: `${category}:${n}`, version: n })) })
    const sha256 = createHash('sha256').update(text).digest('hex')
    const path = `orc/${category}.${sha256.slice(0, 16)}.json`
    files[path] = text
    return { path, license: 'ORC', category, entries: names.length, bytes: Buffer.byteLength(text), sha256 }
  })
  return { files, manifest: { format: 'critcrafter-rules-bundle', schemaVersion: 1, bundle: `${version}-x`, version, foundry: {}, files: listed } }
}

/** `host.before[category]` runs before that file is answered; `host.break[category]` answers for it. */
function staticHost(first) {
  const host = { live: first, asked: [], before: {}, break: {}, offline: false }
  host.fetch = async (url) => {
    if (host.offline) throw new TypeError('Failed to fetch')
    const path = String(url).slice(BASE.length)
    if (path === 'manifest.json') { host.asked.push('manifest'); return new Response(JSON.stringify(host.live.manifest)) }
    const category = path.split('/')[1].split('.')[0]
    host.asked.push(category)
    await host.before[category]?.()
    if (host.break[category]) return host.break[category]()
    return path in host.live.files ? new Response(host.live.files[path]) : new Response('<html>', { status: 404 })
  }
  host.took = () => host.asked.splice(0)
  return host
}

function memoryCache() {
  const files = new Map()
  return {
    files,
    read: async (paths) => new Map(paths.filter((p) => files.has(p)).map((p) => [p, files.get(p)])),
    write: async (path, text) => { files.set(path, text) },
    keepOnly: async (paths) => { for (const p of files.keys()) if (!paths.includes(p)) files.delete(p) },
  }
}

const loaderFor = (host, cache = memoryCache()) => createRulesLoader({ base: BASE, fetch: host.fetch, cache })
const ids = (rules) => rules.entries.map((e) => e.id)
const ONE = release(1, { feat: ['a', 'b'], spell: ['c'], skill: ['d'] })
const TWO = release(2, { feat: ['a', 'b2'], spell: ['c2'], skill: ['d'] })

test('a first visit downloads every category at the same time', async () => {
  const host = staticHost(ONE)
  // No file is answered until all three have been asked for.
  let release3; const all = new Promise((r) => { release3 = r })
  const gate = () => { if (host.asked.length === 4) release3(); return all }
  host.before = { feat: gate, spell: gate, skill: gate }
  const rules = await loaderFor(host)()
  assert.equal(rules.bundle, '1-x')
  assert.deepEqual(ids(rules), ['feat:a', 'feat:b', 'skill:d', 'spell:c'])
})

test('progress runs from nothing to the size of the files that have to be downloaded', async () => {
  const seen = []
  await loaderFor(staticHost(ONE))((p) => seen.push(p))
  const total = ONE.manifest.files.reduce((n, f) => n + f.bytes, 0)
  assert.deepEqual(seen[0], { done: 0, total })
  assert.deepEqual(seen.at(-1), { done: total, total })
  assert.ok(seen.every((p, i) => !i || p.done >= seen[i - 1].done))
})

test('a return visit with an unchanged manifest downloads no category files and reports no download', async () => {
  const host = staticHost(ONE); const cache = memoryCache()
  await loaderFor(host, cache)(); host.took()
  const seen = []
  const rules = await loaderFor(host, cache)((p) => seen.push(p))
  assert.deepEqual(host.took(), ['manifest'])
  assert.deepEqual(seen, [])
  assert.equal(rules.entries.length, 4)
})

test('after a release only the changed categories download, and the old ones leave the cache', async () => {
  const host = staticHost(ONE); const cache = memoryCache()
  await loaderFor(host, cache)(); host.took()
  host.live = TWO
  const rules = await loaderFor(host, cache)()
  assert.deepEqual(host.took().sort(), ['feat', 'manifest', 'spell'])
  assert.deepEqual(ids(rules), ['feat:a', 'feat:b2', 'skill:d', 'spell:c2'])
  assert.deepEqual([...cache.files.keys()].sort(), Object.keys(TWO.files).sort())
})

test('a release landing partway through a download gives the whole new bundle, never a mix', async () => {
  const host = staticHost(ONE)
  // The feats of release 1 arrive; then the site changes, so release 1's spells are gone.
  host.before.spell = async () => { await new Promise((r) => setTimeout(r, 5)); host.live = TWO }
  const rules = await loaderFor(host)()
  assert.equal(rules.bundle, '2-x')
  assert.deepEqual(ids(rules), ['feat:a', 'feat:b2', 'skill:d', 'spell:c2'])
})

test('a host that answers a missing file with its app page (200) is treated the same way', async () => {
  const host = staticHost(ONE)
  host.break.spell = () => { host.live = TWO; host.break = {}; return new Response('<!doctype html>') }
  assert.equal((await loaderFor(host)()).bundle, '2-x')
})

test('a damaged file under an unchanged manifest is an error, not half a bundle, and is not cached', async () => {
  const host = staticHost(ONE); const cache = memoryCache()
  host.break.feat = () => new Response(ONE.files[ONE.manifest.files[0].path].replace('"a"', '"z"'))
  await assert.rejects(loaderFor(host, cache)())
  assert.ok(![...cache.files.keys()].some((p) => p.includes('feat')))
})

test('after a failure, trying again fetches only what is still missing, even with no cache', async () => {
  const host = staticHost(ONE)
  const noCache = { read: async () => { throw new Error('blocked') }, write: async () => { throw new Error('blocked') }, keepOnly: async () => { throw new Error('blocked') } }
  const load = loaderFor(host, noCache)
  host.break.spell = () => { throw new TypeError('Failed to fetch') }
  await assert.rejects(load(), TypeError)
  host.took(); host.break = {}
  assert.equal((await load()).entries.length, 4)
  assert.deepEqual(host.took(), ['manifest', 'spell'])
})

test('without a connection the load fails even when everything is cached', async () => {
  const host = staticHost(ONE); const cache = memoryCache()
  await loaderFor(host, cache)()
  host.offline = true
  await assert.rejects(loaderFor(host, cache)(), TypeError)
})

test('a damaged cached file is downloaded again', async () => {
  const host = staticHost(ONE); const cache = memoryCache()
  await loaderFor(host, cache)(); host.took()
  cache.files.set(ONE.manifest.files[0].path, '{"license":"ORC","cat')
  assert.equal((await loaderFor(host, cache)()).entries.length, 4)
  assert.deepEqual(host.took(), ['manifest', 'feat'])
})
