'use strict'

// "Delete my account" (#756): everything the site keeps under one Firebase Auth user, then the user. The account is shared by
// CritCrafter, Time Tracker and Game Manager, so it all goes. A new per-user place in firestore.rules must be added here.
//
// Every step can be repeated: running it again after a partial failure finishes the job.

/** Collections with one document per user, its id the uid, with everything below it. */
const OWNER_ROOTS = ['critcrafterOwners', 'gameManagerOwners', 'timeTrackerOwners']
const RECENT_SECONDS = 5 * 60
const BATCH = 200 // documents (and, for a viewer link, pairs): under the 500 writes a batch takes

class Refusal extends Error {
  /** @param {'unauthenticated' | 'failed-precondition'} code */
  constructor(code, message) {
    super(message)
    this.code = code
  }
}

/**
 * Whose account to delete: the caller's own, signed in (again) within the last few minutes. Nothing the request says counts.
 * @param {{ uid?: string, token?: { auth_time?: number, firebase?: { sign_in_provider?: string } } } | undefined} auth
 * @param {number} now ms
 */
function callerToDelete(auth, now = Date.now()) {
  if (!auth?.uid || auth.token?.firebase?.sign_in_provider === 'anonymous') {
    throw new Refusal('unauthenticated', 'Sign in first.')
  }
  const at = auth.token?.auth_time
  if (typeof at !== 'number' || now / 1000 - at > RECENT_SECONDS) {
    throw new Refusal('failed-precondition', 'Sign in again first.')
  }
  return auth.uid
}

/** Delete what `query` finds, `BATCH` at a time, with whatever `also` adds for each. */
async function deleteFound(db, query, also = () => []) {
  for (;;) {
    const { docs } = await query.limit(BATCH).get()
    if (!docs.length) return
    const batch = db.batch()
    for (const found of docs) for (const ref of [found.ref, ...also(found)]) batch.delete(ref)
    await batch.commit()
  }
}

async function deleteData(db, uid) {
  // The public links first: they must not outlive a failure further on. A viewer link's share goes with the record that
  // says whose it is, so that neither is ever left without the other.
  await deleteFound(db, db.collection('critcrafterShareOwners').where('uid', '==', uid), (record) => [
    db.collection('critcrafterShares').doc(record.id),
  ])
  await deleteFound(db, db.collection('timeTrackerInvoiceLinks').where('ownerUid', '==', uid))
  for (const root of OWNER_ROOTS) await db.recursiveDelete(db.collection(root).doc(uid))
}

/**
 * @param {{ db: import('firebase-admin/firestore').Firestore, auth: import('firebase-admin/auth').Auth, uid: string }} deps
 */
async function deleteAccount({ db, auth, uid }) {
  await deleteData(db, uid)
  try {
    await auth.deleteUser(uid)
  } catch (error) {
    if (error.code !== 'auth/user-not-found') throw error
  }
  // Again, for what another device saved while this ran.
  await deleteData(db, uid)
}

module.exports = { callerToDelete, deleteAccount, Refusal, OWNER_ROOTS, RECENT_SECONDS }
