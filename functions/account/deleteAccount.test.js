/**
 * Who may delete which account. What gets deleted is tested against the emulators: account-deletion.test.mjs.
 * Run: node --test functions/account/deleteAccount.test.js
 */
const test = require('node:test')
const assert = require('node:assert/strict')
const { callerToDelete, RECENT_SECONDS } = require('./deleteAccount')

const now = 1_800_000_000_000
const caller = (age, provider = 'password') => ({ uid: 'u1', token: { auth_time: now / 1000 - age, firebase: { sign_in_provider: provider } } })

test('a sign-in from the last few minutes deletes its own account', () => {
  assert.equal(callerToDelete(caller(10), now), 'u1')
  assert.equal(callerToDelete(caller(RECENT_SECONDS, 'google.com'), now), 'u1')
})

test('nobody, and an anonymous session, are refused', () => {
  for (const auth of [undefined, {}, caller(0, 'anonymous')]) assert.throws(() => callerToDelete(auth, now), { code: 'unauthenticated' })
})

test('an old sign-in is refused', () => {
  assert.throws(() => callerToDelete(caller(RECENT_SECONDS + 1), now), { code: 'failed-precondition' })
  assert.throws(() => callerToDelete({ uid: 'u1', token: {} }, now), { code: 'failed-precondition' })
})
