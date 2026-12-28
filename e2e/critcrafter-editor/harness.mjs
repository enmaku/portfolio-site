/** What every browser test needs: the two servers run.mjs started, and a browser that can't leave this machine. */
import { chromium } from 'playwright'

export const PROJECT = 'demo-critcrafter' // a demo- project id exists only in the emulators

/**
 * Loopback, plus public hosts that serve only code and fonts: Google's popup sign-in loads its helper from apis.google.com,
 * even against the emulator, and the emulator's sign-in window takes its styles and scripts from the others.
 */
const REACHABLE = ['localhost', '127.0.0.1', 'apis.google.com', 'unpkg.com', 'fonts.googleapis.com', 'fonts.gstatic.com']

/**
 * Every other name fails to resolve, so no request or socket can reach production, whatever the app is configured with.
 * The full Chromium, not Playwright's headless shell: the shell often loses the message Google's window sends back.
 */
export const launchBrowser = () =>
  chromium.launch({ channel: 'chromium', args: [`--host-resolver-rules=MAP * ~NOTFOUND, ${REACHABLE.map((host) => `EXCLUDE ${host}`).join(', ')}`] })

const HOW = 'Run the suite with `npm run test:critcrafter-editor`, which starts them (e2e/critcrafter-editor/README.md).'

async function answers(url, what, at) {
  try {
    await fetch(url, { signal: AbortSignal.timeout(10000) })
  } catch (cause) {
    throw new Error(`${what} isn't running at ${at}. ${HOW}`, { cause })
  }
}

/** Where the app and the emulators are. No defaults: a server that happens to be on a usual port is never used. */
export async function servers(env = process.env) {
  const missing = ['E2E_APP_URL', 'E2E_AUTH_EMULATOR_HOST', 'E2E_FIRESTORE_EMULATOR_HOST'].filter((name) => !env[name])
  if (missing.length) throw new Error(`${missing.join(' and ')} not set. ${HOW}`)
  const { E2E_APP_URL: app, E2E_AUTH_EMULATOR_HOST: auth, E2E_FIRESTORE_EMULATOR_HOST: firestore } = env
  await answers(`http://${auth}/`, 'The Auth emulator', auth)
  await answers(`http://${firestore}/`, 'The Firestore emulator', firestore)
  await answers(app, 'The app', app)
  return { APP: app.replace(/\/$/, ''), AUTH: `http://${auth}`, FIRESTORE: `http://${firestore}` }
}

/** Emulator admin calls, past the security rules. Only the browser tests use these, against the emulators. */
export const OWNER = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }
const ACCOUNTS = `identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts`

/** Remove every account from the Auth emulator. */
export const wipeAccounts = (auth) => fetch(`${auth}/emulator/v1/projects/${PROJECT}/accounts`, { method: 'DELETE' })
/** Remove every document from the Firestore emulator. */
export const wipeFirestore = (firestore) => fetch(`${firestore}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' })
/** Reset both emulators between tests. */
export async function wipeEmulators(auth, firestore) {
  await wipeAccounts(auth)
  await wipeFirestore(firestore)
}
/** Create an account in the Auth emulator. */
export const createAccount = (auth, email, password, verified = true) =>
  fetch(`${auth}/${ACCOUNTS}`, { method: 'POST', headers: OWNER, body: JSON.stringify({ email, password, emailVerified: verified }) })
/** Every account in the Auth emulator, read past the rules. */
export async function queryAccounts(auth) {
  const res = await fetch(`${auth}/${ACCOUNTS}:query`, { method: 'POST', headers: OWNER, body: '{}' })
  return (await res.json()).userInfo ?? []
}
/** The Auth emulator's admin API, as JSON. */
export async function authAdmin(auth, path, init = {}) {
  const res = await fetch(`${auth}${path}`, { ...init, headers: OWNER })
  return res.json()
}
