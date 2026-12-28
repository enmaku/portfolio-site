import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, before, beforeEach, test } from 'node:test'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing'
import { collection, deleteDoc, doc, getDoc, getDocs, query, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore'
import { cloudStore } from './src/features/critcrafter/editor/storage/cloudStore.js'
import { newShareKey, readShare } from './src/features/critcrafter/editor/storage/shareLink.js'

const PROJECT_ID = 'demo-portfolio-firestore-rules'

/** @type {import('@firebase/rules-unit-testing').RulesTestEnvironment} */
let testEnv

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      host: '127.0.0.1',
      port: 8080,
      rules: readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8'),
    },
  })
})

after(async () => {
  await testEnv.cleanup()
})

beforeEach(async () => {
  await testEnv.clearFirestore()
})

function unauthenticatedFirestore() {
  return testEnv.unauthenticatedContext().firestore()
}

test('unauthenticated client can create dungeonRunnerMatchOutcomes/{matchId} once', async () => {
  const db = unauthenticatedFirestore()
  const matchRef = doc(db, 'dungeonRunnerMatchOutcomes/match-abc')
  await assertSucceeds(setDoc(matchRef, { outcomeSchemaVersion: 1, matchId: 'match-abc' }))
  await assertFails(setDoc(matchRef, { outcomeSchemaVersion: 2, matchId: 'match-abc' }))
})

test('unauthenticated client cannot update dungeonRunnerMatchOutcomes/{matchId}', async () => {
  const db = unauthenticatedFirestore()
  const matchRef = doc(db, 'dungeonRunnerMatchOutcomes/match-update')
  await assertSucceeds(setDoc(matchRef, { outcomeSchemaVersion: 1 }))
  await assertFails(
    setDoc(matchRef, { outcomeSchemaVersion: 1, patched: true }, { merge: true }),
  )
})

test('unauthenticated client cannot delete dungeonRunnerMatchOutcomes/{matchId}', async () => {
  const db = unauthenticatedFirestore()
  const matchRef = doc(db, 'dungeonRunnerMatchOutcomes/match-delete')
  await assertSucceeds(setDoc(matchRef, { outcomeSchemaVersion: 1 }))
  const { deleteDoc } = await import('firebase/firestore')
  await assertFails(deleteDoc(matchRef))
})

test('unauthenticated client can read dungeonRunnerMatchOutcomes/{matchId}', async () => {
  const db = unauthenticatedFirestore()
  const matchRef = doc(db, 'dungeonRunnerMatchOutcomes/match-read')
  await assertSucceeds(setDoc(matchRef, { outcomeSchemaVersion: 1 }))
  await assertSucceeds(getDoc(matchRef))
})

function authedFirestore(uid) {
  return testEnv.authenticatedContext(uid).firestore()
}

test('account owner can read and write their gameManagerOwners tree', async () => {
  const db = authedFirestore('owner-1')
  const personRef = doc(db, 'gameManagerOwners/owner-1/people/p1')
  await assertSucceeds(setDoc(personRef, { name: 'Ada', color: '#111111', saved: true }))
  await assertSucceeds(getDoc(personRef))
})

test('account owner cannot read another owner gameManager tree', async () => {
  const ownerDb = authedFirestore('owner-1')
  const personRef = doc(ownerDb, 'gameManagerOwners/owner-1/people/p1')
  await assertSucceeds(setDoc(personRef, { name: 'Ada', color: '#111111', saved: true }))

  const otherDb = authedFirestore('owner-2')
  await assertFails(getDoc(doc(otherDb, 'gameManagerOwners/owner-1/people/p1')))
  await assertFails(setDoc(doc(otherDb, 'gameManagerOwners/owner-1/people/p2'), { name: 'Eve' }))
})

test('unauthenticated client cannot access gameManagerOwners', async () => {
  const db = unauthenticatedFirestore()
  await assertFails(setDoc(doc(db, 'gameManagerOwners/owner-1/people/p1'), { name: 'Ada' }))
  await assertFails(getDoc(doc(db, 'gameManagerOwners/owner-1/people/p1')))
})

test('authenticated client can read bggCatalogGames but cannot write', async () => {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'bggCatalogGames/266192'), {
      bggId: '266192',
      name: 'Wingspan',
      searchPrefixes: ['wing'],
    })
  })

  const db = authedFirestore('owner-1')
  await assertSucceeds(getDoc(doc(db, 'bggCatalogGames/266192')))
  await assertFails(setDoc(doc(db, 'bggCatalogGames/1'), { bggId: '1', name: 'X' }))
})

test('unauthenticated client cannot read bggCatalogGames', async () => {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'bggCatalogGames/266192'), {
      bggId: '266192',
      name: 'Wingspan',
    })
  })

  const db = unauthenticatedFirestore()
  await assertFails(getDoc(doc(db, 'bggCatalogGames/266192')))
})

test('clients cannot read or write bggThingCache', async () => {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'bggThingCache/13'), {
      entry: { catalogEntryId: '13', title: 'Catan' },
      cachedAtMs: Date.now(),
    })
  })

  const authed = authedFirestore('owner-1')
  await assertFails(getDoc(doc(authed, 'bggThingCache/13')))
  await assertFails(
    setDoc(doc(authed, 'bggThingCache/1'), {
      entry: { catalogEntryId: '1', title: 'X' },
      cachedAtMs: Date.now(),
    }),
  )

  const anon = unauthenticatedFirestore()
  await assertFails(getDoc(doc(anon, 'bggThingCache/13')))
})

test('clients cannot read or write rulesEntries or rulesMeta', async () => {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'rulesEntries/feat:toughness'), { name: 'Toughness' })
    await setDoc(doc(context.firestore(), 'rulesMeta/current'), { sha: 'a'.repeat(40) })
  })

  for (const db of [authedFirestore('owner-1'), unauthenticatedFirestore()]) {
    await assertFails(getDoc(doc(db, 'rulesEntries/feat:toughness')))
    await assertFails(getDocs(collection(db, 'rulesEntries')))
    await assertFails(setDoc(doc(db, 'rulesEntries/feat:new'), { name: 'New' }))
    await assertFails(setDoc(doc(db, 'rulesEntries/feat:toughness'), { name: 'Hacked' }))
    await assertFails(getDoc(doc(db, 'rulesMeta/current')))
    await assertFails(setDoc(doc(db, 'rulesMeta/current'), { sha: 'b'.repeat(40) }))
  }
})

const CAPABILITY_SECRET ='a'.repeat(32)

test('account owner can read and write their timeTrackerOwners tree', async () => {
  const db = authedFirestore('owner-1')
  const projectRef = doc(db, 'timeTrackerOwners/owner-1/projects/p1')
  await assertSucceeds(setDoc(projectRef, { name: 'Alpha', billable: false }))
  await assertSucceeds(getDoc(projectRef))
})

test('account owner can create a client and invoice capability lookup', async () => {
  const db = authedFirestore('owner-1')
  await assertSucceeds(
    setDoc(
      doc(db, 'timeTrackerOwners/owner-1/clients/c1'),
      { id: 'c1', name: 'Julia', invoiceLinkSecret: CAPABILITY_SECRET },
      { merge: true },
    ),
  )
  await assertSucceeds(getDocs(collection(db, 'timeTrackerOwners/owner-1/clients')))
  await assertSucceeds(
    setDoc(
      doc(db, `timeTrackerInvoiceLinks/${CAPABILITY_SECRET}`),
      { ownerUid: 'owner-1', clientId: 'c1', clientName: 'Julia' },
      { merge: true },
    ),
  )
})

test('account owner cannot create an invoice lookup for another owner', async () => {
  const db = authedFirestore('owner-1')
  await assertFails(
    setDoc(doc(db, `timeTrackerInvoiceLinks/${CAPABILITY_SECRET}`), {
      ownerUid: 'owner-2',
      clientId: 'c1',
    }),
  )
})

test('account owner cannot read another owner timeTracker tree', async () => {
  const ownerDb = authedFirestore('owner-1')
  await assertSucceeds(
    setDoc(doc(ownerDb, 'timeTrackerOwners/owner-1/projects/p1'), { name: 'Alpha' }),
  )
  const otherDb = authedFirestore('owner-2')
  await assertFails(getDoc(doc(otherDb, 'timeTrackerOwners/owner-1/projects/p1')))
  await assertFails(setDoc(doc(otherDb, 'timeTrackerOwners/owner-1/projects/p2'), { name: 'Eve' }))
})

test('unauthenticated client cannot access time tracker projects or time entries', async () => {
  const db = unauthenticatedFirestore()
  await assertFails(setDoc(doc(db, 'timeTrackerOwners/owner-1/projects/p1'), { name: 'Alpha' }))
  await assertFails(getDoc(doc(db, 'timeTrackerOwners/owner-1/projects/p1')))
  await assertFails(setDoc(doc(db, 'timeTrackerOwners/owner-1/timeEntries/e1'), { projectId: 'p1' }))
})

test('unauthenticated client can read a capability lookup and matching invoices', async () => {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore()
    await setDoc(doc(db, `timeTrackerInvoiceLinks/${CAPABILITY_SECRET}`), {
      ownerUid: 'owner-1',
      clientId: 'c1',
    })
    await setDoc(doc(db, 'timeTrackerOwners/owner-1/invoices/inv1'), {
      clientId: 'c1',
      linkSecret: CAPABILITY_SECRET,
      invoiceTotalCents: 1000,
      amountPaidCents: 0,
    })
  })

  const db = unauthenticatedFirestore()
  await assertSucceeds(getDoc(doc(db, `timeTrackerInvoiceLinks/${CAPABILITY_SECRET}`)))
  await assertSucceeds(getDoc(doc(db, 'timeTrackerOwners/owner-1/invoices/inv1')))
  await assertFails(
    getDocs(
      query(
        collection(db, 'timeTrackerOwners/owner-1/invoices'),
        where('linkSecret', '==', CAPABILITY_SECRET),
      ),
    ),
  )
  await assertSucceeds(
    getDocs(
      query(
        collection(db, 'timeTrackerOwners/owner-1/invoices'),
        where('clientId', '==', 'c1'),
        where('linkSecret', '==', CAPABILITY_SECRET),
      ),
    ),
  )
})

test('unauthenticated client can update amount paid only on a capability invoice', async () => {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore()
    await setDoc(doc(db, `timeTrackerInvoiceLinks/${CAPABILITY_SECRET}`), {
      ownerUid: 'owner-1',
      clientId: 'c1',
    })
    await setDoc(doc(db, 'timeTrackerOwners/owner-1/invoices/inv1'), {
      clientId: 'c1',
      linkSecret: CAPABILITY_SECRET,
      invoiceTotalCents: 1000,
      amountPaidCents: 0,
    })
  })

  const db = unauthenticatedFirestore()
  const invoiceRef = doc(db, 'timeTrackerOwners/owner-1/invoices/inv1')
  await assertSucceeds(setDoc(invoiceRef, { amountPaidCents: 1000 }, { merge: true }))
  await assertFails(setDoc(invoiceRef, { invoiceTotalCents: 1 }, { merge: true }))
})

test('regenerated capability secret no longer reads invoices', async () => {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'timeTrackerOwners/owner-1/invoices/inv1'), {
      clientId: 'c1',
      linkSecret: 'b'.repeat(32),
      invoiceTotalCents: 1000,
      amountPaidCents: 0,
    })
  })

  const db = unauthenticatedFirestore()
  await assertFails(getDoc(doc(db, 'timeTrackerOwners/owner-1/invoices/inv1')))
})

test('movie vote debug log: any client appends entries, nobody edits them', async () => {
  const db = unauthenticatedFirestore()
  const entryRef = doc(db, 'movieVoteDebugLogs/ABC123-2026-12-17T19-30-00-000Z/entries/e1')
  await assertSucceeds(
    setDoc(entryRef, { dir: 'send', op: 'set', path: '/x', payloadJson: '{}', seq: 1 }),
  )
  await assertFails(setDoc(entryRef, { dir: 'recv', payloadJson: '{}' }))
  await assertFails(
    setDoc(doc(db, 'movieVoteDebugLogs/ABC123-x/entries/e2'), { dir: 'sideways', payloadJson: '{}' }),
  )
  await assertSucceeds(getDocs(collection(db, 'movieVoteDebugLogs/ABC123-2026-12-17T19-30-00-000Z/entries')))
})

test('movie vote debug log header is create-only and logs are not listable', async () => {
  const db = unauthenticatedFirestore()
  const headerRef = doc(db, 'movieVoteDebugLogs/ABC123-hdr')
  await assertSucceeds(setDoc(headerRef, { suffix: 'ABC123', hostClientId: 'C1', hostName: 'H', enabledAt: 1 }))
  await assertFails(setDoc(headerRef, { suffix: 'ZZZ' }))
  await assertFails(setDoc(doc(db, 'movieVoteDebugLogs/ABC123-bad'), { junk: true }))
  await assertFails(getDocs(collection(db, 'movieVoteDebugLogs')))
})

// CritCrafter cloud characters (#752), through the editor's own cloud store wherever a real client would do the same.
const OWNERS = 'critcrafterOwners'
const signedIn = (uid, claims = {}) =>
  testEnv.authenticatedContext(uid, { email_verified: true, firebase: { sign_in_provider: 'password' }, ...claims }).firestore()
const character = (id, name = 'Brakka') => ({
  document: { id, meta: { name, updatedAt: '2026-12-26T00:00:00.000Z' }, choices: { level: 1, slots: [] } },
  meta: { folder: 'Vaults', autosave: true },
  table: { play: { hp: { damage: 4, temp: 0 } }, toy: { state: '{}' } },
})
/** The writes of one new character, as a client that isn't the editor might send them. */
function handWritten(db, uid, id, count, { json = '{}', counter = true } = {}) {
  const batch = writeBatch(db)
  batch.set(doc(db, `${OWNERS}/${uid}/characters/${id}`), { json })
  if (counter) batch.set(doc(db, `${OWNERS}/${uid}`), { count, last: id })
  return batch.commit()
}
const seedCount = (uid, count) =>
  testEnv.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), `${OWNERS}/${uid}`), { count, last: 'seed' }))

test('critcrafter: an owner saves, lists, reopens, refiles and deletes a character, and the counter follows', async () => {
  const db = signedIn('ann')
  const store = cloudStore(db, 'ann')
  const saved = await store.save(character('c1'), { expected: null })
  assert.deepEqual([saved.summary.name, saved.meta.folder], ['Brakka', 'Vaults'])
  await store.setTable('c1', { play: { hp: { damage: 6, temp: 0 } } })
  await store.setMeta('c1', { folder: 'Crypts' })
  const again = cloudStore(signedIn('ann'), 'ann')
  assert.deepEqual((await again.list()).map((e) => [e.id, e.meta.folder, e.revision]), [['c1', 'Crypts', saved.revision]])
  const found = await again.load('c1')
  assert.deepEqual(found.document, character('c1').document)
  assert.deepEqual(found.table, { play: { hp: { damage: 6, temp: 0 } }, toy: { state: '{}' } })
  await again.save(character('c1', 'Brakka II'), { expected: saved.revision })
  await assert.rejects(store.save(character('c1'), { expected: saved.revision }), { code: 'conflict' })
  assert.equal((await getDoc(doc(db, `${OWNERS}/ann`))).data().count, 1)
  await again.remove('c1')
  await again.remove('c1')
  await again.setTable('c1', { play: {} })
  assert.deepEqual([await again.load('c1'), await again.list()], [null, []])
  assert.equal((await getDoc(doc(db, `${OWNERS}/ann`))).data().count, 0)
})

test('critcrafter: a removal that names a revision takes only that one, and leaves a changed one', async () => {
  const store = cloudStore(signedIn('ann'), 'ann')
  const first = await store.save(character('c1'), { expected: null })
  const second = await store.save(character('c1', 'Two'), { expected: first.revision })
  await assert.rejects(store.remove('c1', { expected: first.revision }), { code: 'conflict' })
  assert.equal((await store.load('c1')).document.meta.name, 'Two')
  await store.remove('c1', { expected: second.revision })
  assert.equal(await store.load('c1'), null)
})

test('critcrafter: nobody but the owner, confirmed and not anonymous, gets at anything', async () => {
  await cloudStore(signedIn('ann'), 'ann').save(character('c1'))
  const others = {
    stranger: signedIn('bob'),
    'signed out': unauthenticatedFirestore(),
    unconfirmed: signedIn('ann', { email_verified: false }),
    anonymous: signedIn('ann', { firebase: { sign_in_provider: 'anonymous' } }),
  }
  for (const [who, db] of Object.entries(others)) {
    for (const path of ['', '/characters/c1', '/characterMeta/c1', '/tables/c1']) {
      await assertFails(getDoc(doc(db, `${OWNERS}/ann${path}`)), `${who} reads ${path}`)
    }
    await assertFails(getDocs(collection(db, `${OWNERS}/ann/characterMeta`)), `${who} lists`)
    await assertFails(handWritten(db, 'ann', 'c2', 2), `${who} creates`)
    await assertFails(setDoc(doc(db, `${OWNERS}/ann/characters/c1`), { json: '{}' }), `${who} overwrites`)
    await assertFails(setDoc(doc(db, `${OWNERS}/ann/characterMeta/c1`), { folder: 'x' }, { merge: true }), `${who} refiles`)
    await assertFails(setDoc(doc(db, `${OWNERS}/ann/tables/c1`), { play: '{}' }, { merge: true }), `${who} plays`)
    await assertFails(deleteDoc(doc(db, `${OWNERS}/ann/characters/c1`)), `${who} deletes`)
  }
})

test('critcrafter: a character is capped at 256 KB, counted in bytes', async () => {
  const db = signedIn('ann')
  await assertSucceeds(handWritten(db, 'ann', 'c1', 1, { json: 'x'.repeat(262144) }))
  await assertFails(handWritten(db, 'ann', 'c2', 2, { json: 'x'.repeat(262145) }))
  await assertFails(handWritten(db, 'ann', 'c2', 2, { json: 'é'.repeat(131073) }))
  await assertFails(setDoc(doc(db, `${OWNERS}/ann/characters/c1`), { json: 'x'.repeat(262145) }))
  await assertFails(setDoc(doc(db, `${OWNERS}/ann/characters/c1`), { json: '{}', more: 'x' }))
  await assertFails(setDoc(doc(db, `${OWNERS}/ann/tables/c1`), { play: 'x'.repeat(262145) }))
  const big = character('c3')
  big.document.details = 'x'.repeat(262144)
  await assert.rejects(cloudStore(db, 'ann').save(big), { code: 'too-large' })
})

test('critcrafter: an account holds 100 characters, and the counter cannot be dodged', async () => {
  const db = signedIn('ann')
  await assertFails(handWritten(db, 'ann', 'c1', 1, { counter: false }))
  await assertSucceeds(handWritten(db, 'ann', 'c1', 1))
  await assertFails(handWritten(db, 'ann', 'c2', 2, { counter: false }))
  await assertFails(handWritten(db, 'ann', 'c2', 1))
  // Two characters for one step of the counter.
  const two = writeBatch(db)
  two.set(doc(db, `${OWNERS}/ann/characters/c2`), { json: '{}' })
  two.set(doc(db, `${OWNERS}/ann/characters/c3`), { json: '{}' })
  two.set(doc(db, `${OWNERS}/ann`), { count: 2, last: 'c2' })
  await assertFails(two.commit())
  await assertFails(setDoc(doc(db, `${OWNERS}/ann`), { count: 0, last: 'c1' }))
  await assertFails(deleteDoc(doc(db, `${OWNERS}/ann`)))
  await assertFails(deleteDoc(doc(db, `${OWNERS}/ann/characters/c1`)))
  // Nothing is kept beside a character that isn't there.
  await assertFails(setDoc(doc(db, `${OWNERS}/ann/tables/none`), { play: '{}' }))
  await assertFails(setDoc(doc(db, `${OWNERS}/ann/characterMeta/none`), { folder: 'x' }))

  await seedCount('ann', 99)
  await assertSucceeds(handWritten(db, 'ann', 'c100', 100))
  await assertFails(handWritten(db, 'ann', 'c101', 101))
  const store = cloudStore(db, 'ann')
  await assert.rejects(store.save(character('c101'), { expected: null }), { code: 'limit' })
  // At the limit, what is there can still be saved, and deleting makes room.
  await store.save(character('c1'))
  await store.remove('c100')
  await store.save(character('c101'), { expected: null })
})

test('critcrafter: several characters saved and deleted at once are all counted', async () => {
  const db = signedIn('ann')
  const store = cloudStore(db, 'ann')
  const ids = ['a', 'b', 'c', 'd', 'e', 'f']
  await Promise.all(ids.map((id) => store.save(character(id))))
  await Promise.all(ids.slice(1).map((id) => store.remove(id)))
  assert.equal((await getDoc(doc(db, `${OWNERS}/ann`))).data().count, 1)
})

// Viewer links (#754): a share anyone can get by its key, and a private record of whose it is.
const SHARES = 'critcrafterShares'
const RECORDS = 'critcrafterShareOwners'
const linkOf = async (store, id) => (await store.list()).find((e) => e.id === id).meta.shareKey
/** What the server holds, read past the rules. */
async function stored(path) {
  let data
  await testEnv.withSecurityRulesDisabled(async (c) => { data = (await getDoc(doc(c.firestore(), path))).data() })
  return data ?? null
}
const counts = async () => {
  let got
  await testEnv.withSecurityRulesDisabled(async (c) => { got = await Promise.all([SHARES, RECORDS].map(async (name) => (await getDocs(collection(c.firestore(), name))).size)) })
  return got
}

test('critcrafter: a saved character is published under a long key that anyone can get and nobody can list', async () => {
  const store = cloudStore(signedIn('ann'), 'ann')
  const saved = await store.save(character('c1'), { expected: null })
  const key = saved.meta.shareKey
  assert.match(key, /^[0-9a-f]{40}$/)
  const nobody = unauthenticatedFirestore()
  const share = (await assertSucceeds(getDoc(doc(nobody, `${SHARES}/${key}`)))).data()
  assert.deepEqual(Object.keys(share), ['json'])
  assert.deepEqual(JSON.parse(share.json), character('c1').document)
  assert.deepEqual(await readShare(nobody, key), character('c1').document)
  assert.equal(await readShare(nobody, 'f'.repeat(40)), null)
  for (const db of [nobody, signedIn('ann'), signedIn('bob')]) {
    await assertFails(getDocs(collection(db, SHARES)))
    await assertFails(getDocs(collection(db, RECORDS)))
    await assertFails(getDoc(doc(db, `${RECORDS}/${key}`)))
  }
  assert.equal((await stored(`${RECORDS}/${key}`)).uid, 'ann')

  // A save keeps the key and publishes what was saved; table state and filing never reach it.
  await store.save(character('c1', 'Brakka II'))
  await store.setTable('c1', { play: {} })
  await store.setMeta('c1', { folder: 'Crypts' })
  assert.equal(await linkOf(store, 'c1'), key)
  assert.equal((await readShare(nobody, key)).meta.name, 'Brakka II')
})

test('critcrafter: a new link, a delete and a move away take down the old share and its record', async () => {
  const store = cloudStore(signedIn('ann'), 'ann')
  const { meta: { shareKey: first } } = await store.save(character('c1'), { expected: null })
  const { meta: { shareKey: second } } = await store.newLink('c1')
  assert.notEqual(second, first)
  assert.equal(await linkOf(store, 'c1'), second)
  assert.deepEqual([await stored(`${SHARES}/${first}`), await stored(`${RECORDS}/${first}`)], [null, null])
  assert.deepEqual(await readShare(unauthenticatedFirestore(), second), character('c1').document)
  assert.deepEqual(await counts(), [1, 1])
  // A move to the browser removes the revision it read; a delete removes whatever is there.
  const { entry } = await store.load('c1')
  await store.remove('c1', { expected: entry.revision })
  assert.deepEqual(await counts(), [0, 0])
  await store.save(character('c2'), { expected: null })
  await store.remove('c2')
  assert.deepEqual(await counts(), [0, 0])
  assert.equal(await store.newLink('c2'), null)
})

test('critcrafter: a character kept without a link gets one at its next save or when asked', async () => {
  const db = signedIn('ann')
  const old = (id, count) => {
    const batch = writeBatch(db)
    batch.set(doc(db, `${OWNERS}/ann/characters/${id}`), { json: JSON.stringify(character(id).document) })
    batch.set(doc(db, `${OWNERS}/ann/characterMeta/${id}`), { revision: 'r', savedAt: 's', summary: { name: 'Brakka', level: 1, class: '', ancestry: '', heritage: '' } })
    batch.set(doc(db, `${OWNERS}/ann`), { count, last: id })
    return batch.commit()
  }
  await assertSucceeds(old('c1', 1))
  await assertSucceeds(old('c2', 2))
  const store = cloudStore(db, 'ann')
  assert.match((await store.save(character('c1'))).meta.shareKey, /^[0-9a-f]{40}$/)
  assert.match((await store.newLink('c2')).meta.shareKey, /^[0-9a-f]{40}$/)
  assert.deepEqual(await counts(), [2, 2])
})

test('critcrafter: someone who has the link cannot take it over', async () => {
  const ann = cloudStore(signedIn('ann'), 'ann')
  const { meta: { shareKey: key } } = await ann.save(character('c1'), { expected: null })
  const mine = await cloudStore(signedIn('bob'), 'bob').save(character('b1'), { expected: null })
  const bob = signedIn('bob')
  const theirs = doc(bob, `${SHARES}/${key}`)
  const record = doc(bob, `${RECORDS}/${key}`)
  const meta = doc(bob, `${OWNERS}/bob/characterMeta/b1`)
  const forged = { uid: 'bob', characterId: 'b1', nonce: 'a'.repeat(64) }
  const batched = (...writes) => { const batch = writeBatch(bob); for (const write of writes) write(batch); return batch.commit() }

  for (const db of [bob, unauthenticatedFirestore()]) {
    await assertFails(setDoc(doc(db, `${SHARES}/${key}`), { json: '{}' }))
    await assertFails(deleteDoc(doc(db, `${SHARES}/${key}`)))
    await assertFails(setDoc(doc(db, `${RECORDS}/${key}`), forged))
    await assertFails(deleteDoc(doc(db, `${RECORDS}/${key}`)))
  }
  await assertFails(batched((b) => b.delete(theirs), (b) => b.delete(record)))
  await assertFails(batched((b) => b.set(record, forged), (b) => b.set(theirs, { json: '{}' }), (b) => b.update(meta, { shareKey: key })))
  await assertFails(updateDoc(meta, { shareKey: key }))
  assert.deepEqual(await readShare(unauthenticatedFirestore(), key), character('c1').document)

  // The link is replaced, and its key is free: still nobody else's to publish under.
  await ann.newLink('c1')
  await assertFails(batched((b) => b.set(record, forged), (b) => b.set(theirs, { json: '{}' }),
    (b) => b.update(meta, { shareKey: key }), (b) => b.delete(doc(bob, `${SHARES}/${mine.meta.shareKey}`)), (b) => b.delete(doc(bob, `${RECORDS}/${mine.meta.shareKey}`))))
  assert.equal(await readShare(unauthenticatedFirestore(), key), null)
})

test('critcrafter: a link cannot be left behind, made without a character, or oversized', async () => {
  const db = signedIn('ann')
  const store = cloudStore(db, 'ann')
  const { meta: { shareKey: key } } = await store.save(character('c1'), { expected: null })
  // The character can't go and leave its link up, nor can the meta forget it.
  const batch = writeBatch(db)
  for (const part of ['characters', 'characterMeta', 'tables']) batch.delete(doc(db, `${OWNERS}/ann/${part}/c1`))
  batch.set(doc(db, `${OWNERS}/ann`), { count: 0, last: 'c1' })
  await assertFails(batch.commit())
  await assertFails(updateDoc(doc(db, `${OWNERS}/ann/characterMeta/c1`), { shareKey: '' }))
  // Half a link is no link.
  await assertFails(deleteDoc(doc(db, `${SHARES}/${key}`)))
  await assertFails(deleteDoc(doc(db, `${RECORDS}/${key}`)))
  // A second link for the same character, beside the one its meta names.
  const extra = await newShareKey('ann')
  const second = writeBatch(db)
  second.set(doc(db, `${SHARES}/${extra.key}`), { json: '{}' })
  second.set(doc(db, `${RECORDS}/${extra.key}`), { uid: 'ann', characterId: 'c1', nonce: extra.nonce })
  await assertFails(second.commit())
  await assertFails(setDoc(doc(db, `${SHARES}/${extra.key}`), { json: '{}' }))
  await assertFails(setDoc(doc(db, `${SHARES}/${key}`), { json: 'x'.repeat(262145) }))
  await assertFails(setDoc(doc(db, `${SHARES}/${key}`), { json: '{}', uid: 'ann' }))
  await assertSucceeds(setDoc(doc(db, `${SHARES}/${key}`), { json: '{}' }))
  for (const claims of [{ email_verified: false }, { firebase: { sign_in_provider: 'anonymous' } }]) {
    await assertFails(setDoc(doc(signedIn('ann', claims), `${SHARES}/${key}`), { json: '{}' }))
  }
})
