'use strict'
// Research script for #683: the resolver's warm-instance LRU cache can evict, during one request's prefetch,
// a key that the same request found already cached (and so did not fetch). resolve() then misses a name
// that is in the corpus. Run from the repo root:  node docs/research/pathmuncher-warnings/cache-eviction.cjs
const path = require('node:path')
const fn = path.resolve(__dirname, '../../../functions/critcrafter')
const { createResolver } = require(path.join(fn, 'resolve'))
const { memoryStore, entry } = require(path.join(fn, 'test/memoryStore'))

;(async () => {
  const docs = [entry('spell', 'Alarm'), ...Array.from({ length: 10 }, (_, i) => entry('feat', `Feat ${i}`))]
  const resolver = createResolver({ store: memoryStore(docs), cacheMax: 5 })
  await resolver.prefetch([{ name: 'Alarm' }]) // request 1 caches "alarm"
  // request 2 needs Alarm again plus five new names: "alarm" is skipped as cached, then evicted as oldest
  await resolver.prefetch([{ name: 'Alarm' }, ...Array.from({ length: 5 }, (_, i) => ({ name: `Feat ${i}` }))])
  console.log('Alarm resolves after request 2 prefetch:', Boolean(resolver.resolve('Alarm', ['spell'])))
})()
