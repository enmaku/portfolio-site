import { getApps } from 'firebase/app'
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore'
import { getPortfolioAuth } from './auth.js'

/** @type {import('firebase/firestore').Firestore | null} */
let instance = null

/** `host:port` of the Firestore emulator, for local runs and browser tests. A production build ignores it. */
function emulatorHost() {
  const env = typeof import.meta.env !== 'undefined' ? import.meta.env : {}
  if (env.PROD) return ''
  const fromProcess = typeof process !== 'undefined' && process.env ? process.env : {}
  const key = 'VITE_FIREBASE_FIRESTORE_EMULATOR_HOST'
  return String(env[key] ?? fromProcess[key] ?? '').trim()
}

/** Firestore of the site's one Firebase app; null where Firebase isn't configured. */
export function getPortfolioFirestore() {
  if (instance) return instance
  if (!getPortfolioAuth()) return null // makes the app
  instance = getFirestore(getApps()[0])
  const emulator = emulatorHost()
  if (emulator) {
    const [host, port] = emulator.split(':')
    connectFirestoreEmulator(instance, host, Number(port))
  }
  return instance
}
