import { pathbuilderJsonUrl } from './pathbuilderId.js'

/** The only runtime check the viewer makes on a sheet. */
export const SUPPORTED_SCHEMA_VERSION = 1

export const FAILURE_MESSAGES = {
  network: "CritCrafter couldn't reach Pathbuilder. Check your connection and try again.",
  unavailable: 'Pathbuilder is unavailable right now. Try again in a moment.',
  'not-found': 'Build not found or no longer shared. Check the id, or try another.',
  'hero-unreachable': "CritCrafter couldn't reach the Strength of Thousands site. Check your connection and try again.",
  'hero-not-found': 'That Strength of Thousands hero was not found.',
  'sheet-failed': "CritCrafter couldn't build this sheet.",
  'schema-unsupported': 'CritCrafter has been updated. Reload the page to update.',
}

/**
 * @typedef {'network' | 'unavailable' | 'not-found' | 'hero-unreachable' | 'hero-not-found' | 'sheet-failed' | 'schema-unsupported'} FailureState
 * @typedef {{ ok: true, sheet: any, body: string }} LoadOk
 * @typedef {{ ok: false, state: FailureState, retry: boolean, tryAnother: boolean, message: string }} LoadFailure
 */

/**
 * @param {FailureState} state
 * @param {boolean} retry
 * @returns {LoadFailure}
 */
function fail(state, retry) {
  return { ok: false, state, retry, tryAnother: state === 'not-found' || state === 'hero-not-found', message: FAILURE_MESSAGES[state] }
}

async function safeJson(res) {
  try {
    return await res.json()
  } catch {
    return null
  }
}

/** @returns {Promise<{ ok: true, body: string } | { ok: false, failure: LoadFailure }>} */
export async function fetchPathbuilderBody(id, fetchImpl) {
  let body
  try {
    const res = await fetchImpl(pathbuilderJsonUrl(id))
    if (res.status === 404) return { ok: false, failure: fail('not-found', false) }
    if (!res.ok) return { ok: false, failure: fail('unavailable', true) }
    body = await res.text()
  } catch {
    return { ok: false, failure: fail('network', true) }
  }

  let parsed
  try {
    parsed = JSON.parse(body)
  } catch {
    // HTTP 200 with a body that is not JSON: no build to show (SPEC state 3), not an outage.
    return { ok: false, failure: fail('not-found', false) }
  }
  if (!parsed || parsed.success !== true || !parsed.build) return { ok: false, failure: fail('not-found', false) }
  return { ok: true, body }
}

/**
 * SoT hero file `{ pathbuilderId, displayName, build, ... }`: the `build` is re-wrapped in the
 * Pathbuilder envelope the sheet function expects. Plain GET, no custom headers.
 * @returns {Promise<{ ok: true, body: string } | { ok: false, failure: LoadFailure }>}
 */
async function fetchHeroBody(heroUrl, fetchImpl) {
  try {
    const res = await fetchImpl(heroUrl)
    if (res.status === 404) return { ok: false, failure: fail('hero-not-found', false) }
    if (!res.ok) return { ok: false, failure: fail('hero-unreachable', true) }
    const hero = await safeJson(res)
    if (!hero?.build || typeof hero.build !== 'object') {
      return { ok: false, failure: fail('hero-not-found', false) }
    }
    return { ok: true, body: JSON.stringify({ success: true, build: hero.build }) }
  } catch {
    return { ok: false, failure: fail('hero-unreachable', true) }
  }
}

/**
 * POST an export body to the sheet function and return the sheet. `petAnswers` (spec #653) rides along as the one
 * optional extra top-level key; with none the body goes out verbatim. Used by the first load and, with the
 * in-memory body, by every later answer (no Pathbuilder refetch).
 * @returns {Promise<{ ok: true, sheet: any } | LoadFailure>}
 */
export async function buildSheetFromBody({ body, petAnswers, fetchImpl, functionUrl, getAppCheckToken }) {
  try {
    /** @type {Record<string, string>} */
    const headers = { 'Content-Type': 'application/json' }
    const token = getAppCheckToken ? await getAppCheckToken().catch(() => null) : null
    if (token) headers['X-Firebase-AppCheck'] = token
    const withAnswers = petAnswers && Object.keys(petAnswers).length > 0
    const res = await fetchImpl(functionUrl, {
      method: 'POST',
      headers,
      body: withAnswers ? JSON.stringify({ ...JSON.parse(body), petAnswers }) : body,
    })
    if (!res.ok) {
      const err = await safeJson(res)
      return fail('sheet-failed', err?.error?.code !== 'invalid_build')
    }
    const sheet = await safeJson(res)
    if (!sheet || typeof sheet !== 'object') return fail('sheet-failed', true)
    if (sheet.schemaVersion !== SUPPORTED_SCHEMA_VERSION) return fail('schema-unsupported', false)
    return { ok: true, sheet }
  } catch {
    return fail('sheet-failed', true)
  }
}

/**
 * Relay: browser GET to Pathbuilder or to a SoT hero file (no custom headers, so no preflight), POST the body verbatim to
 * the sheet function, return the sheet. Nothing is cached.
 * @param {object} p
 * @param {string} [p.id] Normalised Pathbuilder id (Pathbuilder source).
 * @param {string} [p.heroUrl] Full URL of a Strength of Thousands `heroes/<slug>.json` (hero source; wins over `id`).
 * @param {typeof fetch} p.fetchImpl
 * @param {string} p.functionUrl Full URL of the `critcrafterSheet` function.
 * @param {object} [p.petAnswers] Stored pet answers, posted as the optional `petAnswers` key.
 * @param {() => Promise<string | null>} [p.getAppCheckToken]
 * @param {(step: 'fetching' | 'building') => void} [p.onStep]
 * @returns {Promise<LoadOk | LoadFailure>}
 */
export async function loadSheet({ id, heroUrl, petAnswers, fetchImpl, functionUrl, getAppCheckToken, onStep }) {
  onStep?.('fetching')
  const source = heroUrl ? await fetchHeroBody(heroUrl, fetchImpl) : await fetchPathbuilderBody(id, fetchImpl)
  if (!source.ok) return source.failure
  const body = source.body

  onStep?.('building')
  const built = await buildSheetFromBody({ body, petAnswers, fetchImpl, functionUrl, getAppCheckToken })
  return built.ok ? { ...built, body } : built
}
