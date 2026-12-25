import test from 'node:test'
import assert from 'node:assert/strict'
import { signInMessage } from './signInMessages.js'

const say = (code, doing) => signInMessage({ code, message: 'raw' }, doing)

test('a wrong password, an unknown email and a disabled account read the same', () => {
  const m = say('auth/invalid-credential', 'signIn')
  for (const code of ['auth/wrong-password', 'auth/user-not-found', 'auth/user-disabled', 'auth/invalid-login-credentials']) assert.equal(say(code, 'signIn'), m)
})

test('closing the Google window says nothing', () => {
  assert.equal(say('auth/popup-closed-by-user', 'google'), '')
  assert.equal(say('auth/cancelled-popup-request', 'google'), '')
})

test('problems the user can act on are named', () => {
  assert.match(say('auth/network-request-failed', 'signIn'), /connection/)
  assert.match(say('auth/popup-blocked', 'google'), /pop-up/)
  assert.match(say('auth/weak-password', 'signUp'), /longer/)
  assert.match(say('auth/invalid-email', 'signUp'), /email address/)
  assert.match(say('auth/too-many-requests', 'reset'), /few minutes/)
})

test('anything unexpected is plain words, never the raw error', () => {
  for (const doing of ['google', 'signIn', 'signUp', 'reset', 'confirm']) {
    assert.doesNotMatch(say('auth/internal-error', doing), /raw|auth\//)
    assert.ok(signInMessage(new Error('raw'), doing))
  }
})
