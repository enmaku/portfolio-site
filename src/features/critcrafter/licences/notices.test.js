import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { NOTICES, TABLES_LICENCE, loadNotice } from './notices.js'

const reply = (body, { status = 200, type = 'text/plain; charset=utf-8' } = {}) =>
  async () => new Response(body, { status, headers: { 'content-type': type } })

test('the page links to a published notice for each licence', () => {
  assert.deepEqual(NOTICES.map((n) => n.license), ['ORC', 'OGL'])
  for (const { path } of NOTICES) {
    assert.ok(existsSync(fileURLToPath(new URL(`../../../../public/${path}`, import.meta.url))), path)
  }
})

test("a notice's text is loaded from its address", async () => {
  assert.equal(await loadNotice('/x/NOTICE.txt', reply('ORC Notice')), 'ORC Notice')
})

test("a missing notice is an error, even where the site answers with its own page or the network fails", async () => {
  await assert.rejects(loadNotice('/x', reply('gone', { status: 404 })))
  await assert.rejects(loadNotice('/x', reply('<!doctype html>', { type: 'text/html' })))
  await assert.rejects(loadNotice('/x', async () => { throw new TypeError('Failed to fetch') }))
})

test('the tables licence link points at the committed licence file', () => {
  assert.equal(TABLES_LICENCE, 'https://github.com/enmaku/portfolio-site/blob/main/scripts/critcrafter-hand-authored/LICENSE.md')
  assert.ok(existsSync(fileURLToPath(new URL('../../../../scripts/critcrafter-hand-authored/LICENSE.md', import.meta.url))))
})
