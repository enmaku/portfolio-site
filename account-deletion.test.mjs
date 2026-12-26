/**
 * The deleteAccount function's work against the Auth and Firestore emulators. Never touches production Firebase.
 * Run: npm run test:account-deletion
 */
import test, { before, beforeEach, after } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

const require = createRequire(new URL('./functions/package.json', import.meta.url))
const { deleteAccount } = require('./account/deleteAccount.js')

const PROJECT = 'demo-critcrafter'
let app, db, auth

before(() => {
  // Without these the Admin SDK would go to production.
  assert.ok(process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST, 'run with npm run test:account-deletion')
  const admin = require('firebase-admin')
  app = admin.initializeApp({ projectId: PROJECT })
  db = app.firestore()
  auth = app.auth()
})
after(() => app?.delete())
beforeEach(async () => {
  await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' })
  await fetch(`http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/emulator/v1/projects/${PROJECT}/accounts`, { method: 'DELETE' })
  for (const uid of ['ada', 'ben']) await seed(uid)
})

/** Something in every place the site keeps a user's data. */
async function seed(uid) {
  await auth.createUser({ uid, email: `${uid}@example.com` })
  const docs = {
    [`critcrafterOwners/${uid}`]: { count: 1, last: 'c1' },
    [`critcrafterOwners/${uid}/characters/c1`]: { json: '{}' },
    [`critcrafterOwners/${uid}/characterMeta/c1`]: { shareKey: `key-${uid}` },
    [`critcrafterOwners/${uid}/tables/c1`]: { play: '{}' },
    [`critcrafterShares/key-${uid}`]: { json: '{}' },
    [`critcrafterShareOwners/key-${uid}`]: { uid, characterId: 'c1' },
    [`timeTrackerInvoiceLinks/link-${uid}`]: { ownerUid: uid, clientId: 'k' },
    // Time Tracker and Game Manager don't always write the owner's own document: what is below it goes all the same.
    [`timeTrackerOwners/${uid}/clients/k`]: { name: 'Client' },
    [`timeTrackerOwners/${uid}/projects/p`]: { name: 'Project' },
    [`timeTrackerOwners/${uid}/timeEntries/t`]: { minutes: 5 },
    [`timeTrackerOwners/${uid}/invoices/i`]: { linkSecret: `link-${uid}` },
    [`gameManagerOwners/${uid}`]: { created: true },
    [`gameManagerOwners/${uid}/people/p`]: { name: 'Person' },
    [`gameManagerOwners/${uid}/collection/g/notes/n`]: { text: 'deeper' },
  }
  for (const [path, data] of Object.entries(docs)) await db.doc(path).set(data)
}

/** Every document there is, by path. */
async function everything() {
  const found = {}
  async function walk(collections) {
    for (const collection of collections) {
      // listDocuments also names documents that hold nothing but subcollections.
      for (const ref of await collection.listDocuments()) {
        const snapshot = await ref.get()
        if (snapshot.exists) found[ref.path] = snapshot.data()
        await walk(await ref.listCollections())
      }
    }
  }
  await walk(await db.listCollections())
  return found
}
const users = async () => (await auth.listUsers()).users.map((u) => u.uid).sort()
const of = (all, uid) => Object.fromEntries(Object.entries(all).filter(([path, data]) => `${path} ${JSON.stringify(data)}`.includes(uid)))

test('nothing of the user is left, and the other user is untouched', async () => {
  const was = await everything()
  assert.equal(Object.keys(of(was, 'ada')).length, 14)
  await deleteAccount({ db, auth, uid: 'ada' })
  assert.deepEqual(await everything(), of(was, 'ben'))
  assert.deepEqual(await users(), ['ben'])
})

test('running it again after a partial failure finishes the job', async () => {
  const was = await everything()
  let calls = 0
  const failing = {
    batch: () => db.batch(),
    collection: (name) => db.collection(name),
    recursiveDelete: (ref) => (++calls === 2 ? Promise.reject(new Error('cut off')) : db.recursiveDelete(ref)),
  }
  await assert.rejects(deleteAccount({ db: failing, auth, uid: 'ada' }), /cut off/)
  assert.deepEqual(await users(), ['ada', 'ben'], 'the user stays while data is left, so they can try again')
  assert.ok(Object.keys(of(await everything(), 'ada')).length)
  await deleteAccount({ db, auth, uid: 'ada' })
  assert.deepEqual(await everything(), of(was, 'ben'))
  assert.deepEqual(await users(), ['ben'])
})

test('it also finishes when the user is already gone', async () => {
  await auth.deleteUser('ada')
  await deleteAccount({ db, auth, uid: 'ada' })
  assert.deepEqual(of(await everything(), 'ada'), {})
})

test('more links than one batch holds all go', async () => {
  const batch = db.batch()
  for (let i = 0; i < 230; i++) batch.set(db.doc(`timeTrackerInvoiceLinks/many-${i}`), { ownerUid: 'ada' })
  await batch.commit()
  await deleteAccount({ db, auth, uid: 'ada' })
  assert.deepEqual(of(await everything(), 'ada'), {})
})
