import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createMemoryHistory, createRouter } from 'vue-router'
import routes from '../../../router/routes.js'
import { getInstallableAppForPath, getShareEntryForPath } from '../../../share-metadata.js'

const router = createRouter({ history: createMemoryHistory(), routes })
const resolve = (path) => router.resolve(path)
const componentOf = (path) => String(resolve(path).matched[0]?.components?.default)

test('/projects/critcrafter/edit and /edit/<id> open the editor, without the project shell', () => {
  for (const [path, id] of [
    ['/projects/critcrafter/edit', ''],
    ['/projects/critcrafter/edit/c101', 'c101'],
  ]) {
    const to = resolve(path)
    assert.equal(to.matched.length, 1, path)
    assert.match(componentOf(path), /CritcrafterEditorPage\.vue/, path)
    assert.equal(to.params.id || '', id, path)
  }
})

test('/projects/critcrafter/view/<share key> opens the editor, read-only', () => {
  const to = resolve('/projects/critcrafter/view/7f3ac21b')
  assert.match(componentOf('/projects/critcrafter/view/7f3ac21b'), /CritcrafterEditorPage\.vue/)
  assert.equal(to.params.shareKey, '7f3ac21b')
})

test('the licences page has its own address', () => {
  assert.match(componentOf('/projects/critcrafter/licences'), /CritcrafterLicencesPage\.vue/)
})

test('the character viewer keeps its own route', () => {
  const to = resolve('/projects/critcrafter?id=123456')
  assert.equal(to.matched[0].path, '/projects/critcrafter')
  assert.doesNotMatch(componentOf('/projects/critcrafter'), /CritcrafterEditorPage/)
})

test('an editor or viewer link has no share card, title or app of its own', () => {
  for (const path of ['/projects/critcrafter/edit', '/projects/critcrafter/edit/c101', '/projects/critcrafter/view/7f3ac21b']) {
    assert.equal(getShareEntryForPath(path), null, path)
    assert.equal(getInstallableAppForPath(path), null, path)
  }
})

test('the site navigation links to the editor under Projects -> Desktop', () => {
  const src = readFileSync(
    fileURLToPath(new URL('../../../layouts/MainLayout.vue', import.meta.url)),
    'utf8',
  )
  assert.match(src, /to: '\/projects\/critcrafter\/edit',\s*\n\s*label: 'CritCrafter',/)
})

test('the privacy page has its own address', () => {
  assert.match(componentOf('/privacy'), /PrivacyPage\.vue/)
})
