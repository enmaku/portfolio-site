/**
 * Firestore sink for the Movie Vote debug communications log.
 *
 * Layout: `movieVoteDebugLogs/{logId}` (header, created once by the host) and
 * `movieVoteDebugLogs/{logId}/entries/{autoId}` (one doc per packet, from every client).
 * Firestore is imported lazily so the SDK only loads for debug rooms.
 */

import { getApps } from 'firebase/app'
import { getMovieVoteDatabase } from '../firebase/rtdb.js'

export const MOVIE_VOTE_DEBUG_LOGS_COLLECTION = 'movieVoteDebugLogs'

/** Firestore batches allow 500 writes; stay under it. */
const MAX_BATCH_WRITES = 400

/** @type {Promise<{ fs: typeof import('firebase/firestore'), db: import('firebase/firestore').Firestore }> | null} */
let firestorePromise = null

function loadFirestore() {
  if (!firestorePromise) {
    firestorePromise = (async () => {
      getMovieVoteDatabase()
      const app = getApps()[0]
      if (!app) throw new Error('Firebase app not initialized')
      const fs = await import('firebase/firestore')
      return { fs, db: fs.getFirestore(app) }
    })()
    firestorePromise.catch(() => {
      firestorePromise = null
    })
  }
  return firestorePromise
}

/**
 * @param {string} logId
 * @param {import('./debugLog.js').MovieVoteDebugLogEntry[]} entries
 * @returns {Promise<void>}
 */
export async function writeDebugLogEntriesToFirestore(logId, entries) {
  if (!entries.length) return
  const { fs, db } = await loadFirestore()
  const entriesCol = fs.collection(db, MOVIE_VOTE_DEBUG_LOGS_COLLECTION, logId, 'entries')
  for (let i = 0; i < entries.length; i += MAX_BATCH_WRITES) {
    const batch = fs.writeBatch(db)
    for (const entry of entries.slice(i, i + MAX_BATCH_WRITES)) {
      batch.set(fs.doc(entriesCol), { ...entry, serverTs: fs.serverTimestamp() })
    }
    await batch.commit()
  }
}

/**
 * Create-only header so logs are listable in the Firebase console. A second create
 * (host reconnect) is rejected by rules and ignored here.
 * @param {string} logId
 * @param {{ suffix: string, hostClientId: string, hostName: string, enabledAt: number }} meta
 * @returns {Promise<void>}
 */
export async function writeDebugLogHeaderToFirestore(logId, meta) {
  try {
    const { fs, db } = await loadFirestore()
    await fs.setDoc(fs.doc(db, MOVIE_VOTE_DEBUG_LOGS_COLLECTION, logId), {
      ...meta,
      createdAt: fs.serverTimestamp(),
    })
  } catch {
    void 0
  }
}
