import test from 'node:test'
import assert from 'node:assert/strict'
import { assembleBundle, checkManifest } from './bundle.js'

const manifest = {
  format: 'critcrafter-rules-bundle', schemaVersion: 1, bundle: '3-abc', version: 3, foundry: { repo: 'foundryvtt/pf2e', sha: 'f'.repeat(40) },
  files: [
    { path: 'ogl/feat.2.json', license: 'OGL', category: 'feat', entries: 1 },
    { path: 'orc/alias.3.json', license: 'ORC', category: 'alias', entries: 1 },
    { path: 'orc/feat.1.json', license: 'ORC', category: 'feat', entries: 2 },
  ],
}
const files = {
  'ogl/feat.2.json': { license: 'OGL', category: 'feat', entries: [{ id: 'feat:b' }] },
  'orc/alias.3.json': { license: 'ORC', category: 'alias', entries: [{ category: 'alias', kind: 'name', from: 'old b', to: ['feat:b'] }] },
  'orc/feat.1.json': { license: 'ORC', category: 'feat', entries: [{ id: 'feat:a' }, { id: 'feat:c' }] },
}

test('a loaded bundle is one list of entries by id, with the aliases apart', () => {
  assert.deepEqual(assembleBundle(manifest, (path) => files[path]), {
    bundle: '3-abc', version: 3, foundry: manifest.foundry,
    entries: [{ id: 'feat:a' }, { id: 'feat:b' }, { id: 'feat:c' }],
    aliases: [{ category: 'alias', kind: 'name', from: 'old b', to: ['feat:b'] }],
  })
})

test('a file that is not the one the manifest lists is refused', () => {
  assert.throws(() => assembleBundle(manifest, (path) => (path === 'orc/feat.1.json' ? files['ogl/feat.2.json'] : files[path])), /orc\/feat\.1\.json/)
  assert.throws(() => assembleBundle(manifest, (path) => (path === 'orc/feat.1.json' ? undefined : files[path])), /orc\/feat\.1\.json/)
})

test('a manifest of another kind or a newer schema is refused', () => {
  assert.throws(() => checkManifest({ format: 'something-else' }), /not a rules bundle/)
  assert.throws(() => checkManifest({ ...manifest, schemaVersion: 2 }), { code: 'newer-schema' })
})
