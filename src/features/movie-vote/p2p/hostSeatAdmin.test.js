import assert from 'node:assert/strict'
import test from 'node:test'
import { createHostSeatAdmin } from './hostSeatAdmin.js'
import { createMovieVoteWireState } from './movieVoteWireState.js'
import { HOST_PARTICIPANT_ID } from '../core.js'

function setup({ storePhase = 'voting', sessionPhase = 'hosting', isHost = true } = {}) {
  const wireState = createMovieVoteWireState()
  wireState.guestDrafts.set('P1', { picks: [], ready: true })
  wireState.guestDrafts.set('P2', { picks: [], ready: true })
  wireState.stableIdToParticipant.set('S1', 'P1')
  wireState.stableIdToParticipant.set('S2', 'P2')
  const calls = []
  const store = {
    phase: storePhase,
    setMyQuorumRequired: () => {},
    setReadyToVote: () => {},
    removeParticipantFromVote: (pid) => calls.push(`removeFromVote:${pid}`),
  }
  const admin = createHostSeatAdmin({
    wireState,
    roomChild: (suffix, path) => `${suffix}/${path}`,
    setRtdb: async (ref, v) => {
      calls.push(`set:${ref}=${v}`)
    },
    remove: async (ref) => {
      calls.push(`remove:${ref}`)
    },
    getSessionSuffix: () => 'ROOM01',
    isHostRole: () => isHost,
    getSessionPhase: () => sessionPhase,
    getStore: () => store,
    tryCompileBallot: () => calls.push('tryCompileBallot'),
    tryFinishVoting: () => calls.push('tryFinishVoting'),
    hostBroadcastState: () => calls.push('broadcast'),
    hostBroadcastStatePersist: async () => {
      calls.push('broadcastPersist')
    },
    cancelParticipantRemoval: () => {},
  })
  return { admin, wireState, calls }
}

for (const phase of ['suggest', 'voting', 'results']) {
  test(`host can remove a guest during ${phase} phase`, async () => {
    const { admin, wireState, calls } = setup({ storePhase: phase })
    await admin.removeGuestParticipant('P1')
    assert.ok(!wireState.guestDrafts.has('P1'))
    assert.ok(wireState.guestDrafts.has('P2'))
    assert.ok(calls.includes('set:ROOM01/kicked/S1=true'))
    assert.ok(calls.includes('removeFromVote:P1'))
  })
}

test('removing a stale voter re-checks whether voting can finish, then persists state', async () => {
  const { admin, calls } = setup({ storePhase: 'voting' })
  await admin.removeGuestParticipant('P2')
  const tail = calls.filter((c) => ['tryFinishVoting', 'broadcastPersist'].includes(c))
  assert.deepEqual(tail, ['tryFinishVoting', 'broadcastPersist'])
})

test('clear guests works during voting and keeps nothing but the host', async () => {
  const { admin, wireState, calls } = setup({ storePhase: 'voting' })
  await admin.clearGuestParticipants()
  assert.equal(wireState.guestDrafts.size, 0)
  assert.ok(calls.includes('removeFromVote:P1'))
  assert.ok(calls.includes('removeFromVote:P2'))
  assert.ok(calls.includes('tryFinishVoting'))
})

test('host seat cannot be removed, and guests cannot remove anyone', async () => {
  const host = setup()
  await host.admin.removeGuestParticipant(HOST_PARTICIPANT_ID)
  assert.equal(host.calls.length, 0)

  const guest = setup({ isHost: false, sessionPhase: 'guest_connected' })
  await guest.admin.removeGuestParticipant('P1')
  await guest.admin.clearGuestParticipants()
  assert.equal(guest.calls.length, 0)
  assert.ok(guest.wireState.guestDrafts.has('P1'))
})
