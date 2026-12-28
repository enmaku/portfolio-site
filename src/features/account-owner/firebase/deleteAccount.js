import { getApps } from 'firebase/app'
import { connectFunctionsEmulator, getFunctions, httpsCallable } from 'firebase/functions'
import { getPortfolioAuth } from './auth.js'

const REGION = 'us-central1'
const TIMEOUT = 540000 // as the function's own

let instance = null

/** `host:port` of the Functions emulator, for local runs and browser tests. A production build ignores it. */
function emulatorHost() {
  const env = typeof import.meta.env !== 'undefined' ? import.meta.env : {}
  if (env.PROD) return ''
  const fromProcess = typeof process !== 'undefined' && process.env ? process.env : {}
  const key = 'VITE_FIREBASE_FUNCTIONS_EMULATOR_HOST'
  return String(env[key] ?? fromProcess[key] ?? '').trim()
}

function functions() {
  if (instance) return instance
  if (!getPortfolioAuth()) return null // makes the app
  instance = getFunctions(getApps()[0], REGION)
  const emulator = emulatorHost()
  if (emulator) {
    const [host, port] = emulator.split(':')
    connectFunctionsEmulator(instance, host, Number(port))
  }
  return instance
}

/**
 * Have the deleteAccount function (functions/account) delete the signed-in user and everything the site keeps under them, in
 * every project. It takes a sign-in from the last few minutes (reauthenticateAccountOwner).
 * @returns {Promise<void>}
 */
export async function deleteAccountAndData() {
  const at = functions()
  if (!at) throw new Error('Firebase is not configured')
  await httpsCallable(at, 'deleteAccount', { timeout: TIMEOUT })()
}
