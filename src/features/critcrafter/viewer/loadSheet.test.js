import test from 'node:test'
import assert from 'node:assert/strict'
import { loadSheet, buildSheetFromBody, FAILURE_MESSAGES } from './loadSheet.js'
import { minimalSheet } from '../test/minimalSheet.js'

const BASE = 'https://fn.example/critcrafterSheet'
const pbBody = JSON.stringify({ success: true, build: { name: 'x' } })

function res(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => (typeof body === 'string' ? body : JSON.stringify(body)),
    json: async () => (typeof body === 'string' ? JSON.parse(body) : body),
  }
}

/** Routes by URL: pathbuilder vs function. */
function router({ pb, fn }) {
  const calls = []
  const fetchImpl = async (url, init) => {
    calls.push({ url: String(url), init })
    const handler = String(url).startsWith('https://pathbuilder2e.com') ? pb : fn
    const r = await handler(url, init)
    return r
  }
  return { fetchImpl, calls }
}

const opts = (fetchImpl, extra = {}) => ({
  id: '42',
  fetchImpl,
  functionUrl: BASE,
  getAppCheckToken: async () => 'tok',
  ...extra,
})

test('happy path: plain GET to Pathbuilder, verbatim POST to the function with App Check, sheet returned', async () => {
  const sheet = minimalSheet()
  const steps = []
  const { fetchImpl, calls } = router({
    pb: async () => res(200, pbBody),
    fn: async () => res(200, sheet),
  })
  const r = await loadSheet(opts(fetchImpl, { onStep: (s) => steps.push(s) }))
  assert.deepEqual(r, { ok: true, sheet, body: pbBody })
  assert.deepEqual(steps, ['fetching', 'building'])
  assert.equal(calls[0].url, 'https://pathbuilder2e.com/json.php?id=42')
  assert.equal(calls[0].init, undefined, 'no custom headers or options on the Pathbuilder GET')
  assert.equal(calls[1].url, BASE)
  assert.equal(calls[1].init.method, 'POST')
  assert.equal(calls[1].init.body, pbBody)
  assert.equal(calls[1].init.headers['X-Firebase-AppCheck'], 'tok')
})

test('no App Check token configured: the header is simply omitted', async () => {
  const { fetchImpl, calls } = router({
    pb: async () => res(200, pbBody),
    fn: async () => res(200, minimalSheet()),
  })
  await loadSheet(opts(fetchImpl, { getAppCheckToken: async () => null }))
  assert.equal('X-Firebase-AppCheck' in calls[1].init.headers, false)
})

async function failure(routes, extra) {
  const { fetchImpl } = router(routes)
  const r = await loadSheet(opts(fetchImpl, extra))
  assert.equal(r.ok, false)
  return r
}

test('failure 1: network or CORS failure reaching Pathbuilder, retryable', async () => {
  const r = await failure({
    pb: async () => {
      throw new TypeError('Failed to fetch')
    },
  })
  assert.equal(r.state, 'network')
  assert.equal(r.retry, true)
  assert.equal(r.message, FAILURE_MESSAGES.network)
  assert.match(r.message, /couldn.t reach Pathbuilder/i)
})

test('failure 2: HTTP error other than 404 is "unavailable", retryable', async () => {
  for (const status of [500, 503, 403]) {
    const r = await failure({ pb: async () => res(status, 'x') })
    assert.equal(r.state, 'unavailable')
    assert.equal(r.retry, true)
    assert.match(r.message, /Pathbuilder is unavailable/i)
  }
})

test('failure 3: 404 or 200 without a build is "not found", no Retry, offers another id', async () => {
  const a = await failure({ pb: async () => res(404, { success: false, error: 'Build not found.' }) })
  const b = await failure({ pb: async () => res(200, { success: false }) })
  const c = await failure({ pb: async () => res(200, '<html>not json</html>') })
  for (const r of [a, b, c]) {
    assert.equal(r.state, 'not-found')
    assert.equal(r.retry, false)
    assert.equal(r.tryAnother, true)
    assert.match(r.message, /build not found or no longer shared/i)
  }
})

test('failure 4: every sheet-function failure collapses to one state; Retry hidden only for invalid_build', async () => {
  const pb = async () => res(200, pbBody)
  const cases = [
    [async () => res(500, { error: { code: 'internal', message: 'x' } }), true],
    [async () => res(413, { error: { code: 'too_large', message: 'x' } }), true],
    [async () => res(429, 'nope'), true],
    [async () => res(200, 'not json'), true],
    [
      async () => {
        throw new TypeError('Failed to fetch')
      },
      true,
    ],
    [async () => res(422, { error: { code: 'invalid_build', message: 'x' } }), false],
  ]
  for (const [fn, retry] of cases) {
    const r = await failure({ pb, fn })
    assert.equal(r.state, 'sheet-failed')
    assert.equal(r.retry, retry)
    assert.match(r.message, /CritCrafter couldn.t build this sheet/i)
  }
})

test('unknown schemaVersion is a hard reload-to-update state', async () => {
  const sheet = { ...minimalSheet(), schemaVersion: 2 }
  const r = await failure({ pb: async () => res(200, pbBody), fn: async () => res(200, sheet) })
  assert.equal(r.state, 'schema-unsupported')
  assert.equal(r.retry, false)
  assert.match(r.message, /reload/i)
})

test('every failure offers a way back to the landing (tryAnother)', async () => {
  const pb = async () => res(200, pbBody)
  const cases = [
    { pb: async () => { throw new TypeError('Failed to fetch') } },
    { pb: async () => res(500, 'x') },
    { pb: async () => res(404, 'x') },
    { pb, fn: async () => res(500, { error: { code: 'internal' } }) },
    { pb, fn: async () => res(422, { error: { code: 'invalid_build' } }) },
    { pb, fn: async () => res(200, { ...minimalSheet(), schemaVersion: 2 }) },
  ]
  for (const routes of cases) {
    const r = await failure(routes)
    assert.equal(r.tryAnother, true, `${r.state} offers a way back`)
  }
})

const HERO_URL = 'https://sot.example/heroes/anya.json'
const heroFile = { pathbuilderId: 1, displayName: 'Anya', build: { name: 'Anya', level: 2 } }

function heroRouter({ hero, fn }) {
  const calls = []
  const fetchImpl = async (url, init) => {
    calls.push({ url: String(url), init })
    return String(url) === HERO_URL ? hero(url, init) : fn(url, init)
  }
  return { fetchImpl, calls }
}

test('hero source: plain GET to SoT, build re-wrapped in the Pathbuilder envelope, Pathbuilder never contacted', async () => {
  const sheet = minimalSheet()
  const { fetchImpl, calls } = heroRouter({ hero: async () => res(200, heroFile), fn: async () => res(200, sheet) })
  const r = await loadSheet(opts(fetchImpl, { id: undefined, heroUrl: HERO_URL }))
  assert.deepEqual(r, { ok: true, sheet, body: JSON.stringify({ success: true, build: heroFile.build }) })
  assert.equal(calls.length, 2)
  assert.equal(calls[0].url, HERO_URL)
  assert.equal(calls[0].init, undefined, 'no custom headers on the SoT GET')
  assert.equal(calls[1].url, BASE)
  assert.deepEqual(JSON.parse(calls[1].init.body), { success: true, build: heroFile.build })
  assert.ok(!calls.some((c) => c.url.includes('pathbuilder2e.com')))
})

test('hero source failures: unreachable is retryable, 404 or no build is "hero not found"', async () => {
  const unreachable = [
    async () => {
      throw new TypeError('Failed to fetch')
    },
    async () => res(500, 'x'),
  ]
  for (const hero of unreachable) {
    const { fetchImpl } = heroRouter({ hero, fn: async () => res(200, minimalSheet()) })
    const r = await loadSheet(opts(fetchImpl, { heroUrl: HERO_URL }))
    assert.equal(r.state, 'hero-unreachable')
    assert.equal(r.retry, true)
    assert.equal(r.tryAnother, true)
  }
  for (const hero of [async () => res(404, 'nope'), async () => res(200, { displayName: 'x' }), async () => res(200, 'not json')]) {
    const { fetchImpl } = heroRouter({ hero, fn: async () => res(200, minimalSheet()) })
    const r = await loadSheet(opts(fetchImpl, { heroUrl: HERO_URL }))
    assert.equal(r.state, 'hero-not-found')
    assert.equal(r.retry, false)
    assert.equal(r.tryAnother, true)
  }
})

test('petAnswers ride along as one extra top-level key; none means the body goes out verbatim', async () => {
  const sheet = minimalSheet()
  const petAnswers = { 'pets:eidolon#1': { id: 'eidolon:dragon eidolon', eidolon: { preset: 'Brazen' } } }
  const { fetchImpl, calls } = router({ pb: async () => res(200, pbBody), fn: async () => res(200, sheet) })
  await loadSheet(opts(fetchImpl, { petAnswers }))
  assert.deepEqual(JSON.parse(calls[1].init.body), { success: true, build: { name: 'x' }, petAnswers })
  const none = router({ pb: async () => res(200, pbBody), fn: async () => res(200, sheet) })
  await loadSheet(opts(none.fetchImpl, { petAnswers: {} }))
  assert.equal(none.calls[1].init.body, pbBody)
})

test('buildSheetFromBody re-posts the in-memory body with new answers and never touches Pathbuilder', async () => {
  const sheet = minimalSheet()
  const { fetchImpl, calls } = router({ pb: async () => res(500, ''), fn: async () => res(200, sheet) })
  const petAnswers = { 'pets:fam#1': { id: 'familiar:', familiar: { skilledSkill: 'Arcana' } } }
  const r = await buildSheetFromBody({ body: pbBody, petAnswers, fetchImpl, functionUrl: BASE })
  assert.deepEqual(r, { ok: true, sheet })
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, BASE)
  assert.deepEqual(JSON.parse(calls[0].init.body).petAnswers, petAnswers)
})

test('buildSheetFromBody reports a failing function as sheet-failed', async () => {
  const { fetchImpl } = router({ pb: async () => res(200, ''), fn: async () => res(500, { error: { code: 'internal' } }) })
  const r = await buildSheetFromBody({ body: pbBody, fetchImpl, functionUrl: BASE })
  assert.equal(r.ok, false)
  assert.equal(r.state, 'sheet-failed')
})
