import { getApps } from 'firebase/app'
import {
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth'
import { createRtdbCore } from '../../p2p/firebase/createRtdbCore.js'

const core = createRtdbCore({ configuredBehavior: 'null', label: 'Account owner Firebase' })

/** @type {ReadonlySet<string>} */
const ACCOUNT_OWNER_PROVIDER_IDS = new Set(['google.com', 'password'])

/** @type {import('firebase/auth').Auth | null} */
let authInstance = null

/**
 * `host:port` of the Auth emulator, for local runs and browser tests. A production build ignores it.
 * @returns {string}
 */
function authEmulatorHost() {
  const env = typeof import.meta.env !== 'undefined' ? import.meta.env : {}
  if (env.PROD) return ''
  const fromProcess = typeof process !== 'undefined' && process.env ? process.env : {}
  const key = 'VITE_FIREBASE_AUTH_EMULATOR_HOST'
  return String(env[key] ?? fromProcess[key] ?? '').trim()
}

/**
 * @returns {boolean}
 */
export function isPortfolioFirebaseConfigured() {
  return core.isConfigured()
}

/**
 * @returns {import('firebase/auth').Auth | null}
 */
export function getPortfolioAuth() {
  if (!isPortfolioFirebaseConfigured()) return null
  if (authInstance) return authInstance

  core.getDatabase()
  const app = getApps()[0]
  if (!app) return null

  authInstance = getAuth(app)
  const emulator = authEmulatorHost()
  if (emulator) connectAuthEmulator(authInstance, `http://${emulator}`, { disableWarnings: true })
  return authInstance
}

/**
 * @param {import('firebase/auth').User | null | undefined} user
 * @returns {boolean}
 */
export function isAccountOwnerUser(user) {
  if (!user || user.isAnonymous) return false

  const providerData = user.providerData ?? []
  if (providerData.length === 0) return false

  return providerData.some(
    (provider) => provider?.providerId && ACCOUNT_OWNER_PROVIDER_IDS.has(provider.providerId),
  )
}

/**
 * @param {(user: import('firebase/auth').User | null) => void} onChange
 * @returns {() => void}
 */
export function subscribeAccountOwnerAuthState(onChange) {
  const auth = getPortfolioAuth()
  if (!auth) {
    onChange(null)
    return () => {}
  }

  return onAuthStateChanged(auth, onChange)
}

/**
 * @returns {Promise<import('firebase/auth').User | null>}
 */
export async function signInWithGooglePopup() {
  const auth = getPortfolioAuth()
  if (!auth) return null

  const provider = new GoogleAuthProvider()
  const credential = await signInWithPopup(auth, provider)
  return credential.user
}

/**
 * @param {string} email
 * @param {string} password
 * @returns {Promise<import('firebase/auth').User | null>}
 */
export async function createAccountWithEmailPassword(email, password) {
  const auth = getPortfolioAuth()
  if (!auth) return null

  const credential = await createUserWithEmailAndPassword(auth, email, password)
  return credential.user
}

/**
 * @param {string} email
 * @param {string} password
 * @returns {Promise<import('firebase/auth').User | null>}
 */
export async function signInWithEmailPassword(email, password) {
  const auth = getPortfolioAuth()
  if (!auth) return null

  const credential = await signInWithEmailAndPassword(auth, email, password)
  return credential.user
}

/**
 * Email the signed-in user a link that confirms their address.
 * @returns {Promise<void>}
 */
export async function sendConfirmationEmail() {
  const user = getPortfolioAuth()?.currentUser
  if (user) await sendEmailVerification(user)
}

/**
 * Read the signed-in user again. Once their email is confirmed the token is renewed too, so security rules see it.
 * @returns {Promise<import('firebase/auth').User | null>}
 */
export async function refreshAccountOwner() {
  const auth = getPortfolioAuth()
  if (!auth?.currentUser) return null
  await reload(auth.currentUser)
  if (auth.currentUser?.emailVerified) await auth.currentUser.getIdToken(true)
  return auth.currentUser
}

/**
 * Sign the signed-in user in again, for what needs a recent sign-in: Google's window for a Google account, the password for any
 * other. The token is renewed, so the server sees the new sign-in.
 * @param {string} [password]
 * @returns {Promise<void>}
 */
export async function reauthenticateAccountOwner(password) {
  const user = getPortfolioAuth()?.currentUser
  if (!user) return
  if (user.providerData.some((p) => p.providerId === 'google.com')) await reauthenticateWithPopup(user, new GoogleAuthProvider())
  else await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password))
  await user.getIdToken(true)
}

/**
 * Email a link for setting a new password. Finishes the same way whether or not the address has an account.
 * @param {string} email
 * @returns {Promise<void>}
 */
export async function sendPasswordReset(email) {
  const auth = getPortfolioAuth()
  if (!auth) return
  try {
    await sendPasswordResetEmail(auth, email)
  } catch (err) {
    if (/** @type {{ code?: string }} */ (err)?.code !== 'auth/user-not-found') throw err
  }
}

/**
 * @returns {Promise<void>}
 */
export async function signOutAccountOwner() {
  const auth = getPortfolioAuth()
  if (!auth) return
  await signOut(auth)
}
