/**
 * Firebase RTDB star hub for Movie Vote (`movieVoteRooms/<suffix>`).
 * Typed messages; host aggregates guest drafts and runs the election facade.
 *
 * Production code imports this module only. Tests use `session.testExports.js` and
 * `session.testWireAccess.js` for facade contract helpers.
 */

import { computed, ref as vueRef } from 'vue'
import { Notify } from 'quasar'
import {
  child,
  get as rawGet,
  onChildAdded as rawOnChildAdded,
  onDisconnect as rawOnDisconnect,
  onValue as rawOnValue,
  ref as dbRef,
  remove as rawRemove,
} from 'firebase/database'
import { useMovieVoteStore } from '../../../stores/movieVote.js'
import { useMovieVoteRoomSessionStore } from '../../../stores/movieVoteRoomSession.js'
import { getMovieVoteDatabase, movieVoteRoomRef, setRtdb as rawSetRtdb } from '../firebase/rtdb.js'
import {
  createMovieVoteDebugLogger,
  makeDebugLogId,
  parseDebugLogFlag,
} from './debugLog.js'
import {
  writeDebugLogEntriesToFirestore,
  writeDebugLogHeaderToFirestore,
} from './debugLogFirestoreSink.js'
import { createStarRoomSession } from '../../p2p/starRoomSessionCore.js'
import {
  HOST_PARTICIPANT_ID,
  compileBallotMovies,
  uniqueMoviesInPicks,
} from '../core.js'
import {
  applyGuestInboxUpdate,
  resetGuestDraftsForSuggestRound,
} from '../guestDraft.js'
import { buildMovieVotePublicPayload } from '../publicPayload.js'
import { withParticipantPresence } from '../participantPresence.js'
import { normalizeParticipantName } from '../participantName.js'
import { hydrateHostWireFromRtdb, pruneNamelessGuestDrafts } from '../hostRtdbHydrate.js'
import { finishVotingIfComplete, forceFinishVoting } from '../finishVoting.js'
import { nextInsufficientMoviesNotice } from '../roomNotice.js'
import {
  runGuestStarReconnectLoop,
  runHostStarReconnectLoop,
} from '../../p2p/starRoomShell.js'
import { getStableClientId } from '../../p2p/identity.js'
import {
  encodeDraft,
  encodeHello,
  encodeHostVisibility,
  encodeState,
  encodeVote,
  encodeRetractVote,
  parseHostVisibility,
  parseState,
  parseWelcome,
} from './protocol.js'
import { ROOM_CLAIM_RESET_PATHS } from './sessionRoomRtdb.js'
import {
  generateRoomSuffix,
  isValidRoomSuffix,
  normalizeRoomSuffixInput,
} from './roomId.js'
import { createGuestInboundWire } from './guestInboundWire.js'
import { createGuestOnlineWire } from './guestOnlineWire.js'
import { createGuestWelcomeKickWire } from './guestWelcomeKickWire.js'
import { createHostInboxWire } from './hostInboxWire.js'
import { createHostSeatAdmin } from './hostSeatAdmin.js'
import { createMovieVoteWireState } from './movieVoteWireState.js'
import { registerMovieVoteTestWireAccess } from './session.testWireAccess.js'

/**
 * A persisted host role resumes after reload only while the room is un-ended and the host
 * pinged within this window; otherwise the host starts clean (ADR 0030).
 */
export const HOST_RESUME_MAX_IDLE_MS = 12 * 60 * 60 * 1000

/**
 * Debug communications log (settings → Debug mode). Every RTDB primitive this module and its
 * wires use goes through `debugLogger.wrapRtdb`, so all clients in a debug room log every
 * packet they send and receive to Firestore.
 */
const debugLogger = createMovieVoteDebugLogger({
  sink: writeDebugLogEntriesToFirestore,
  getContext: () => {
    // `core` / refs are declared below; this only runs on packets, after module init.
    const isHost = core?.isHostRole?.() === true
    const phase = sessionPhase.value
    return {
      clientId: getStableClientId(),
      role: phase === 'idle' ? 'idle' : isHost ? 'host' : 'guest',
      name: useMovieVoteStore().myParticipantName ?? '',
      suffix: sessionSuffix.value,
    }
  },
})

const { get, onChildAdded, onDisconnect, onValue, remove, setRtdb } = debugLogger.wrapRtdb({
  get: rawGet,
  setRtdb: rawSetRtdb,
  remove: rawRemove,
  onValue: rawOnValue,
  onChildAdded: rawOnChildAdded,
  onDisconnect: rawOnDisconnect,
})

if (
  typeof window !== 'undefined' &&
  typeof window.addEventListener === 'function' &&
  typeof document !== 'undefined' &&
  typeof document.addEventListener === 'function'
) {
  window.addEventListener('pagehide', () => {
    void debugLogger.flush()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void debugLogger.flush()
  })
}

/** Log id of the room's active debug log (from RTDB `debugLog`); null when not logging. */
export const roomDebugLogId = vueRef(/** @type {string | null} */ (null))

/**
 * Host's debug-mode choice (persisted in the movie vote store until turned off). Applied to
 * every room this tab hosts while on.
 */
export const debugModePreference = computed({
  get: () => useMovieVoteStore().debugModeEnabled === true,
  set: (v) => useMovieVoteStore().setDebugModeEnabled(v),
})

/**
 * @typedef {object} MovieVoteP2PHandlers
 * @property {(payload: import('../types.js').MovieVotePublicPayload) => void} applyPublicPayload
 * @property {() => void} onWireTeardown
 */

/** @type {MovieVoteP2PHandlers} */
let handlers = {
  applyPublicPayload: () => {},
  onWireTeardown: () => {},
}

let nextSeq = 0

let lastSeenSeq = 0

const wireState = createMovieVoteWireState()
const {
  stableIdToParticipant,
  activeGuestStableIds,
  guestDrafts,
} = wireState

/** @type {Array<() => void>} */
let featureWireUnsubs = []

/** Reactive session UI state for multiplayer (Vue ref; safe to use outside components). */
export const sessionPhase = vueRef(/** @type {import('./types.js').MovieVoteSessionPhase} */ ('idle'))

/** Short user-facing room code while hosting or connected as guest; null when idle. */
export const sessionSuffix = vueRef(/** @type {string | null} */ (null))

/**
 * Monotonic authority `seq` of the last applied host broadcast (guest) or last published
 * state message (host). Wire/sync metadata only — not persisted in Pinia.
 */
export const roomAuthoritySeq = vueRef(0)

/**
 * Guest only: last host-reported tab visibility (`document.visibilityState === 'visible'` on host).
 * Stays `true` when idle / hosting / unknown.
 */
export const remoteHostTabVisible = vueRef(true)

const MIN_DISTINCT_SUGGESTIONS_FOR_READY = 2

/**
 * @returns {string | null} null when every gate passes
 */
function allParticipantsReadyReason() {
  const store = useMovieVoteStore()
  if (!store.readyToVote) return 'host_not_ready'
  let requiredSeats = 1
  for (const [pid, g] of guestDrafts) {
    requiredSeats += 1
    if (!g.ready) return `guest_not_ready:${pid}`
  }
  if (requiredSeats < 2) return 'insufficient_quorum'
  return null
}

/**
 * @param {string} suffix
 * @param {string} path
 */
function roomChild(suffix, path) {
  return child(movieVoteRoomRef(suffix), path)
}

const rtdbPort = {
  get,
  set: (ref, value) => setRtdb(ref, value),
  remove,
  onValue,
  onChildAdded,
  onDisconnect,
}

/**
 * @param {() => void} unsub
 */
function trackFeatureUnsub(unsub) {
  featureWireUnsubs.push(unsub)
}

function clearFeatureWireUnsubs() {
  for (const unsub of featureWireUnsubs) {
    try {
      unsub()
    } catch {
      void 0
    }
  }
  featureWireUnsubs = []
}

/**
 * @param {string} message
 * @param {'positive' | 'negative' | 'warning' | 'info'} [type='info']
 * @param {{ timeout?: number, classes?: string }} [opts]
 * @returns {void}
 */
function notifyP2P(message, type = 'info', opts = {}) {
  const fallback = type === 'negative' ? 4500 : 2800
  const timeout = typeof opts.timeout === 'number' ? opts.timeout : fallback
  const classes = opts.classes ? `mv-notify ${opts.classes}` : 'mv-notify'
  try {
    Notify.create({
      message,
      type,
      position: 'top',
      timeout,
      classes,
    })
  } catch {
    void 0
  }
}

function clearRoomPersistence() {
  try {
    useMovieVoteRoomSessionStore().clear()
  } catch {
    void 0
  }
}

function resetMovieVoteWireState() {
  wireState.resetMaps()
  lastSeenSeq = 0
  roomAuthoritySeq.value = 0
}

function allDraftPicksFlat() {
  const store = useMovieVoteStore()
  const out = [...store.myDraftPicks]
  for (const [, g] of guestDrafts) {
    for (const p of g.picks) out.push(p)
  }
  return out
}

function distinctSuggestedMovieCount() {
  return uniqueMoviesInPicks(allDraftPicksFlat())
}

function buildPublicPayload() {
  const store = useMovieVoteStore()
  return buildMovieVotePublicPayload(store, guestDrafts)
}

/** @type {{ kind: string, id: number } | null} */
let lastRoomNotice = null
let lastSeenRoomNoticeId = /** @type {number | null} */ (null)

/**
 * @param {import('../types.js').MovieVotePublicPayload} payload
 */
function applyPublicPayloadWithRoomNotice(payload) {
  const notice = payload?.roomNotice
  if (
    notice &&
    notice.kind === 'insufficient_movies' &&
    typeof notice.id === 'number' &&
    notice.id !== lastSeenRoomNoticeId
  ) {
    lastSeenRoomNoticeId = notice.id
    notifyP2P('Need at least two different movies before voting.', 'warning')
  }
  handlers.applyPublicPayload(payload, { roomSuffix: sessionSuffix.value })
}

let hostStateBroadcastProbe = 0

function hostBroadcastState() {
  void hostBroadcastStatePersist()
}

/**
 * Persist authority state to RTDB (awaits write). Prefer this after eject.
 * @returns {Promise<void>}
 */
async function hostBroadcastStatePersist() {
  if (!core.isHostRole() || !sessionSuffix.value) return
  hostStateBroadcastProbe += 1
  pruneNamelessGuestDrafts(guestDrafts, stableIdToParticipant)
  const payload = withParticipantPresence(buildPublicPayload(), {
    stableIdToParticipant,
    activeGuestStableIds,
  })
  if (lastRoomNotice) {
    payload.roomNotice = lastRoomNotice
  }
  try {
    const st = useMovieVoteStore()
    st.setParticipants(payload.participants)
    st.setUniqueSuggestedMovieCount(
      typeof payload.uniqueSuggestedMovieCount === 'number' ? payload.uniqueSuggestedMovieCount : 0,
    )
    if (payload.phase === 'suggest' && payload.suggestPicksByParticipant) {
      /** @type {import('../types.js').MoviePick[]} */
      const others = []
      for (const [id, picks] of Object.entries(payload.suggestPicksByParticipant)) {
        if (id === HOST_PARTICIPANT_ID) continue
        if (!Array.isArray(picks)) continue
        for (const pick of picks) others.push({ ...pick })
      }
      st.othersDraftPicks = others
    } else if (payload.phase !== 'suggest') {
      st.othersDraftPicks = []
    }
  } catch {
    void 0
  }
  const msg = encodeState(payload, ++nextSeq)
  roomAuthoritySeq.value = nextSeq
  const epochWrite = setRtdb(roomChild(sessionSuffix.value, 'resetEpoch'), payload.resetEpoch ?? 0)
  try {
    await setRtdb(roomChild(sessionSuffix.value, 'state'), msg)
  } catch {
    void 0
  }
  epochWrite.catch(() => {})
}

function tryCompileBallot() {
  const store = useMovieVoteStore()
  if (store.phase !== 'suggest') return
  if (allParticipantsReadyReason()) return

  const uniqueCount = distinctSuggestedMovieCount()
  if (uniqueCount <= 1) {
    lastRoomNotice = nextInsufficientMoviesNotice({
      allReady: true,
      uniqueCount,
      prevNotice: lastRoomNotice,
    })
    notifyP2P('Need at least two different movies before voting.', 'warning')
    if (lastRoomNotice) lastSeenRoomNoticeId = lastRoomNotice.id
    hostBroadcastState()
    return
  }

  /** @type {import('../types.js').MoviePick[]} */
  const allPicks = store.myDraftPicks.map((p) => ({ ...p }))
  for (const [, g] of guestDrafts) {
    for (const p of g.picks) allPicks.push({ ...p })
  }
  const movies = compileBallotMovies(allPicks)
  if (movies.length < MIN_DISTINCT_SUGGESTIONS_FOR_READY) {
    lastRoomNotice = nextInsufficientMoviesNotice({
      allReady: true,
      uniqueCount: movies.length,
      prevNotice: lastRoomNotice,
    })
    notifyP2P('Need at least two different movies before voting.', 'warning')
    if (lastRoomNotice) lastSeenRoomNoticeId = lastRoomNotice.id
    hostBroadcastState()
    return
  }

  lastRoomNotice = null
  const orderIds = movies.map((m) => m.publicId)
  const voterIds = []
  voterIds.push(HOST_PARTICIPANT_ID)
  for (const [pid] of guestDrafts) {
    voterIds.push(pid)
  }
  store.setVotingState(movies, orderIds, voterIds)
  hostBroadcastState()
}

function tryFinishVoting() {
  const store = useMovieVoteStore()
  if (!finishVotingIfComplete(store)) return
  hostBroadcastState()
}

/**
 * @param {string} participantId
 * @param {{ picks: import('../types.js').MoviePick[], ready: boolean }} entry
 */
function applyGuestDraftFromInbox(participantId, entry) {
  const prev = guestDrafts.get(participantId)
  guestDrafts.set(participantId, applyGuestInboxUpdate(prev, entry))
  tryCompileBallot()
  hostBroadcastState()
}

/**
 * @param {string} participantId
 * @param {string[]} ranking
 * @returns {boolean}
 */
function applyGuestVoteFromInbox(participantId, ranking) {
  const store = useMovieVoteStore()
  if (store.phase !== 'voting') return false
  if (!store.voterIds.includes(participantId)) return false
  const valid = new Set(store.ballotOrderIds)
  if (ranking.length !== store.ballotOrderIds.length) return false
  const seen = new Set()
  for (const id of ranking) {
    if (!valid.has(id) || seen.has(id)) return false
    seen.add(id)
  }
  store.mergeGuestVote(participantId, ranking)
  return true
}

/**
 * @param {string} participantId
 * @returns {boolean}
 */
function applyGuestRetractVoteFromInbox(participantId) {
  const store = useMovieVoteStore()
  if (store.phase !== 'voting') return false
  if (!store.voterIds.includes(participantId)) return false
  if (!(participantId in store.votesByParticipant)) return false
  store.removeGuestVote(participantId)
  return true
}

function handleGuestHostEnded() {
  notifyP2P('The host ended the room.', 'info')
  core.bumpReconnectGeneration()
  clearRoomPersistence()
  resetLocalStateAfterRoomExit()
}

/** @type {ReturnType<typeof createStarRoomSession>} */
let core

const guestOnlineWire = createGuestOnlineWire({
  wireState,
  roomChild,
  setRtdb,
  onDisconnect,
  onChildAdded,
  onValue,
  trackFeatureUnsub,
  scheduleTimer: (fn, ms) => setTimeout(fn, ms),
  cancelTimer: (id) => clearTimeout(id),
  isHostRole: () => core.isHostRole(),
  getSessionPhase: () => sessionPhase.value,
  tryCompileBallot,
  tryFinishVoting,
  hostBroadcastState,
  removeParticipantFromVote: (pid) => useMovieVoteStore().removeParticipantFromVote(pid),
})

const hostSeatAdmin = createHostSeatAdmin({
  wireState,
  roomChild,
  setRtdb,
  remove,
  getSessionSuffix: () => sessionSuffix.value,
  isHostRole: () => core.isHostRole(),
  getSessionPhase: () => sessionPhase.value,
  getStore: () => useMovieVoteStore(),
  tryCompileBallot,
  tryFinishVoting,
  hostBroadcastState,
  hostBroadcastStatePersist,
  cancelParticipantRemoval: guestOnlineWire.cancelParticipantRemoval,
})

const hostInboxWire = createHostInboxWire({
  wireState,
  roomChild,
  setRtdb,
  getSessionSuffix: () => sessionSuffix.value,
  hostBroadcastState,
  hostBroadcastStatePersist,
  tryFinishVoting,
  cancelParticipantRemoval: guestOnlineWire.cancelParticipantRemoval,
  applyGuestDraft: applyGuestDraftFromInbox,
  applyGuestVote: applyGuestVoteFromInbox,
  applyGuestRetractVote: applyGuestRetractVoteFromInbox,
  getHostParticipantName: () => useMovieVoteStore().myParticipantName ?? '',
  getRoomResetEpoch: () => useMovieVoteStore().resetEpoch,
  clearGuestKick: (stableId) => {
    const suffix = sessionSuffix.value
    if (!suffix) return
    remove(roomChild(suffix, `kicked/${stableId}`)).catch(() => {})
  },
})

const guestInboundWire = createGuestInboundWire({
  remoteHostTabVisible,
  getLastSeenSeq: () => lastSeenSeq,
  setLastSeenSeq: (n) => {
    lastSeenSeq = n
    roomAuthoritySeq.value = n
  },
  applyPublicPayload: (payload) => applyPublicPayloadWithRoomNotice(payload),
  onGuestHostEnded: handleGuestHostEnded,
  setMyParticipantId: (id) => useMovieVoteStore().setMyParticipantId(id),
})

export const handleGuestInbound = guestInboundWire.handleGuestInbound

const guestWelcomeKickWire = createGuestWelcomeKickWire({
  roomChild,
  onValue,
  trackFeatureUnsub,
  handleGuestWelcome: (raw) => guestInboundWire.handleGuestWelcome(raw),
  notifyP2P,
  clearRoomPersistence,
  resetLocalStateAfterRoomExit: () => resetLocalStateAfterRoomExit(),
})

core = createStarRoomSession({
  guestPresence: 'strict',
  claimResetPaths: ROOM_CLAIM_RESET_PATHS,
  getStableClientId,
  roomChild,
  rtdb: rtdbPort,
  protocolAdapter: {
    encodeGuestHello: (id) => encodeHello(id, useMovieVoteStore().myParticipantName ?? ''),
    parseHostVisibility,
    hasGuestJoinableState: (stateVal) => parseState(stateVal) != null,
    encodeHostVisibility,
  },
  onPhaseChange: (phase) => {
    sessionPhase.value = phase
  },
  onSuffixChange: (s) => {
    sessionSuffix.value = s
  },
  onSessionEvent: (event) => {
    if (event.type === 'host_ended_room') {
      handleGuestHostEnded()
      return
    }
    if (event.type === 'host_tab_visible') {
      remoteHostTabVisible.value = event.visible
      return
    }
    if (event.type === 'connectivity_offline') {
      const suffix = core.getSuffix()
      if (!suffix) return
      if (event.role === 'guest') {
        void guestReconnectLoop(suffix, core.getReconnectGeneration())
      } else {
        void hostReconnectLoop(suffix, core.getReconnectGeneration())
      }
    }
  },
  onHostInboxMessage: (stableId, raw) => hostInboxWire.handleHostInboxMessage(stableId, raw),
  onGuestAuthorityMessage: (raw) => guestInboundWire.handleGuestState(raw),
  hydrateHost: hydrateHostFromRtdb,
  subscribeFirebaseConnected: (onOffline) => {
    const connectedRef = dbRef(getMovieVoteDatabase(), '.info/connected')
    return onValue(connectedRef, (snap) => {
      if (snap.val() !== false) return
      onOffline()
    })
  },
})

function destroyWireOnly() {
  const suffix = core.getSuffix()
  const sid = core.getGuestStableId()
  if (!core.isHostRole() && suffix && sid) {
    void guestOnlineWire.markGuestOffline(suffix, sid)
  }

  clearFeatureWireUnsubs()
  resetMovieVoteWireState()
  core.destroyWireOnly()
  // Packets after this go to pre-roll and flush again if a reconnect re-reads the flag.
  void debugLogger.deactivate()
  roomDebugLogId.value = null
}

/**
 * Host and guests: follow the room's `debugLog` flag and log while it is set.
 * @param {string} suffix
 */
function wireRoomDebugLogFlag(suffix) {
  trackFeatureUnsub(
    onValue(roomChild(suffix, 'debugLog'), (snap) => {
      const logId = parseDebugLogFlag(snap.val())
      roomDebugLogId.value = logId || null
      if (logId) debugLogger.activate(logId)
      else void debugLogger.deactivate()
    }),
  )
}

/**
 * Host only: turn on the room's debug log unless one is already active.
 * @param {string} suffix
 */
async function ensureRoomDebugLog(suffix) {
  const snap = await get(roomChild(suffix, 'debugLog'))
  if (parseDebugLogFlag(snap.val())) return
  const enabledAt = Date.now()
  const logId = makeDebugLogId(suffix, enabledAt)
  await setRtdb(roomChild(suffix, 'debugLog'), { logId, enabledAt })
  void writeDebugLogHeaderToFirestore(logId, {
    suffix,
    hostClientId: getStableClientId(),
    hostName: useMovieVoteStore().myParticipantName ?? '',
    enabledAt,
  })
}

/**
 * Settings toggle. Host in a room: turns the room-wide log on/off for every client.
 * Idle: remembers the choice for the next hosted room. Guests cannot change it.
 * @param {boolean} enabled
 * @returns {Promise<boolean>} false when not allowed (guest)
 */
export async function setMovieVoteDebugMode(enabled) {
  if (sessionPhase.value === 'guest_connected') return false
  const on = Boolean(enabled)
  debugModePreference.value = on
  const suffix = sessionSuffix.value
  if (core.isHostRole() && sessionPhase.value === 'hosting' && suffix) {
    if (on) await ensureRoomDebugLog(suffix)
    else await remove(roomChild(suffix, 'debugLog'))
  }
  return true
}

/**
 * @typedef {object} MovieVoteP2POutboundSync
 * @property {() => void} hostLocalChanged
 * @property {() => void} hostResetToSuggest
 * @property {() => void} hostReturnToSuggestPreservePicks
 * @property {() => void} hostVotingMethodChanged
 * @property {() => void} guestPushDraft
 * @property {(ranking: string[]) => void} guestSubmitVote
 * @property {() => void} guestRetractVote
 * @property {() => void} hostAfterVoteSubmit
 */

/** @type {MovieVoteP2POutboundSync} */
const movieVoteP2POutboundSync = {
  hostLocalChanged() {
    if (!core.isHostRole() || sessionPhase.value !== 'hosting') return
    tryCompileBallot()
    hostBroadcastState()
  },
  hostResetToSuggest() {
    if (!core.isHostRole() || sessionPhase.value !== 'hosting') return
    resetGuestDraftsForSuggestRound(guestDrafts)
    hostBroadcastState()
  },
  hostReturnToSuggestPreservePicks() {
    if (!core.isHostRole() || sessionPhase.value !== 'hosting') return
    for (const [pid, g] of guestDrafts) {
      guestDrafts.set(pid, { ...g, ready: false })
    }
    lastRoomNotice = null
    hostBroadcastState()
  },
  hostVotingMethodChanged() {
    if (!core.isHostRole() || sessionPhase.value !== 'hosting') return
    hostBroadcastState()
  },
  guestPushDraft() {
    if (core.isHostRole()) return
    const store = useMovieVoteStore()
    const pid = store.myParticipantId
    if (!pid) return
    const row = store.participants.find((p) => p.id === pid)
    const required = row ? row.quorumRequired !== false : true
    core.writeGuestInbox(
      encodeDraft(
        store.myDraftPicks,
        required ? store.readyToVote : false,
        pid,
        store.resetEpoch,
      ),
    )
  },
  guestSubmitVote(ranking) {
    if (core.isHostRole()) return
    const store = useMovieVoteStore()
    const pid = store.myParticipantId
    if (!pid) return
    core.writeGuestInbox(encodeVote(pid, ranking))
  },
  guestRetractVote() {
    if (core.isHostRole()) return
    const pid = useMovieVoteStore().myParticipantId
    if (!pid) return
    core.writeGuestInbox(encodeRetractVote(pid))
  },
  hostAfterVoteSubmit() {
    if (sessionPhase.value !== 'hosting') return
    hostBroadcastState()
    tryFinishVoting()
  },
}

/**
 * Installed once by the Pinia bridge; supplies public payload apply and wire teardown for the session.
 * @param {Partial<MovieVoteP2PHandlers>} h
 * @returns {MovieVoteP2POutboundSync}
 */
export function bindMovieVoteP2PHandlers(h) {
  handlers = { ...handlers, ...h }
  return movieVoteP2POutboundSync
}

/**
 * @param {string} suffix
 * @param {number} gen
 */
function guestReconnectLoop(suffix, gen) {
  return runGuestStarReconnectLoop({
    gen,
    getReconnectGeneration: () => core.getReconnectGeneration(),
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
    notifyReconnectingGuest: (attempt, max) =>
      notifyP2P(`Reconnecting… attempt ${attempt} of ${max}`, 'warning'),
    destroyWireOnly,
    establishGuest: () => establishGuestSession(suffix),
    clearRoomPersistence: () => {},
    notifyGuestReconnectFailed: () =>
      notifyP2P('Could not reconnect. Use Host room / Join room to try again.', 'negative'),
    teardownSession,
  })
}

/**
 * @param {string} suffix
 * @param {number} gen
 */
function hostReconnectLoop(suffix, gen) {
  return runHostStarReconnectLoop({
    gen,
    getReconnectGeneration: () => core.getReconnectGeneration(),
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
    notifyReconnectingHost: (attempt, max) =>
      notifyP2P(`Reconnecting as host… attempt ${attempt} of ${max}`, 'warning'),
    destroyWireOnly,
    establishHost: () => finishHostSession(suffix),
    clearRoomPersistence: () => {},
    notifyHostReconnectFailed: () =>
      notifyP2P('Could not restore hosting. Start a new room or try again later.', 'negative'),
    teardownSession,
  })
}

/**
 * Restore seq, participant slots, and online flags after host reconnect / refresh.
 * @param {string} suffix
 */
async function hydrateHostFromRtdb(suffix) {
  const { nextSeq: restoredSeq } = await hydrateHostWireFromRtdb(suffix, {
    get,
    remove,
    roomChild,
    parseState,
    parseWelcome,
    wireState,
    applyPublicPayload: (p) => applyPublicPayloadWithRoomNotice(p),
    getVotingMethod: () => useMovieVoteStore().votingMethod,
    applyRoomResetEpoch: (epoch) => {
      const st = useMovieVoteStore()
      st.resetEpoch = epoch
      st.roomResetEpoch = epoch
      st.resetEpochRoom = suffix
    },
    applyHostSeatMeta: (hostMeta) => {
      const st = useMovieVoteStore()
      if (hostMeta.name) st.setMyParticipantName(hostMeta.name)
      st.setMyQuorumRequired(hostMeta.quorumRequired)
    },
  })
  if (restoredSeq != null) {
    nextSeq = restoredSeq
    roomAuthoritySeq.value = restoredSeq
  }
}

/**
 * @param {string} suffix
 */
async function finishHostSession(suffix) {
  nextSeq = 0
  lastSeenSeq = 0
  roomAuthoritySeq.value = 0
  await core.finishHostSession(suffix)
  wireRoomDebugLogFlag(suffix)
  if (debugModePreference.value) {
    await ensureRoomDebugLog(suffix).catch(() => {})
  }
  guestOnlineWire.wireHostGuestOnline(suffix)
  const store = useMovieVoteStore()
  store.setMyParticipantId(HOST_PARTICIPANT_ID)
  try {
    const rs = useMovieVoteRoomSessionStore()
    rs.setHost(suffix, store.myParticipantName)
  } catch {
    void 0
  }
  hostBroadcastState()
}

/**
 * @param {string} suffix
 */
async function establishGuestSession(suffix) {
  lastSeenSeq = 0
  roomAuthoritySeq.value = 0
  remoteHostTabVisible.value = true
  await core.establishGuestSession(suffix)
  const stableId = core.getGuestStableId()
  if (!stableId) throw new Error('No active room for that code')
  wireRoomDebugLogFlag(suffix)
  await guestOnlineWire.markGuestOnline(suffix, stableId)
  guestWelcomeKickWire.wireGuestWelcome(suffix, stableId)
  try {
    useMovieVoteRoomSessionStore().setGuest(suffix, useMovieVoteStore().myParticipantName)
  } catch {
    void 0
  }
}

export async function resumeAsHost(rawSuffix, maxAttempts = 10) {
  core.bumpReconnectGeneration()
  teardownSession()
  debugLogger.resetPreroll()

  const suffix = normalizeRoomSuffixInput(rawSuffix)
  if (!isValidRoomSuffix(suffix)) {
    clearRoomPersistence()
    sessionPhase.value = 'idle'
    notifyP2P('Invalid saved room code', 'negative')
    throw new Error('Invalid saved room')
  }

  try {
    const rs = useMovieVoteRoomSessionStore()
    const name = normalizeParticipantName(rs.participantName || useMovieVoteStore().myParticipantName)
    if (name) useMovieVoteStore().setMyParticipantName(name)
  } catch {
    void 0
  }

  sessionPhase.value = 'connecting'
  sessionSuffix.value = suffix

  let lastErr = /** @type {Error | null} */ (null)
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (attempt > 0) {
      await new Promise((r) => setTimeout(r, 350 * attempt))
      notifyP2P(`Still resuming room… attempt ${attempt + 1} of ${maxAttempts}`, 'warning')
    }
    try {
      await finishHostSession(suffix)
      return { suffix }
    } catch (e) {
      lastErr = e instanceof Error ? e : new Error(String(e))
    }
  }

  clearRoomPersistence()
  teardownSession()
  notifyP2P(lastErr?.message ?? 'Could not resume room', 'negative')
  throw lastErr ?? new Error('Could not resume room')
}

/**
 * @param {string} suffix
 * @returns {Promise<boolean>} false only when the room is known ended or stale.
 */
async function isHostRoomFreshForResume(suffix) {
  try {
    const [endedSnap, pingSnap] = await Promise.all([
      get(roomChild(suffix, 'ended')),
      get(roomChild(suffix, 'hostPing')),
    ])
    if (endedSnap.val() != null) return false
    const ping = pingSnap.val()
    if (typeof ping !== 'number') return false
    return Date.now() - ping <= HOST_RESUME_MAX_IDLE_MS
  } catch {
    return true
  }
}

export function resumeMovieVoteSessionIfNeeded() {
  let rs
  try {
    rs = useMovieVoteRoomSessionStore()
  } catch {
    return
  }
  if (!rs.role || !rs.suffix) return
  if (sessionPhase.value !== 'idle') return
  const { role, suffix } = rs
  if (role === 'host') {
    const name = rs.participantName || useMovieVoteStore().myParticipantName
    void isHostRoomFreshForResume(suffix).then((fresh) => {
      if (sessionPhase.value !== 'idle') return
      if (!fresh) {
        clearRoomPersistence()
        resetLocalStateAfterRoomExit()
        return
      }
      if (name) useMovieVoteStore().setMyParticipantName(name)
      resumeAsHost(suffix).catch(() => {})
    })
  } else {
    joinRoom(suffix, { participantName: rs.participantName || undefined }).catch(() => {})
  }
}

export async function startAsHost(opts = {}) {
  const options = typeof opts === 'number' ? { maxAttempts: opts } : opts ?? {}
  const maxAttempts = typeof options.maxAttempts === 'number' ? options.maxAttempts : 12
  const participantName = normalizeParticipantName(options.participantName ?? '')
  if (!participantName) {
    notifyP2P('Enter a name to host.', 'negative')
    throw new Error('Participant name required')
  }

  core.bumpReconnectGeneration()
  teardownSession()
  debugLogger.resetPreroll()
  sessionPhase.value = 'connecting'

  const store = useMovieVoteStore()
  store.setMyParticipantName(participantName)
  store.setMyQuorumRequired(true)

  let lastErr = /** @type {Error | null} */ (null)
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    // Single-use codes (ADR 0030): always random, never the stable host suffix.
    const suffix = generateRoomSuffix(6)

    try {
      if (!(await core.tryClaimHostRoom(suffix))) {
        lastErr = new Error('Room code in use')
        continue
      }
      sessionSuffix.value = suffix
      await finishHostSession(suffix)
      return { suffix }
    } catch (e) {
      lastErr = e instanceof Error ? e : new Error(String(e))
    }
  }

  teardownSession()
  notifyP2P(lastErr?.message ?? 'Could not create room', 'negative')
  throw lastErr ?? new Error('Could not create room')
}

export async function joinRoom(rawSuffix, opts = {}) {
  const options = opts ?? {}
  let participantName = normalizeParticipantName(options.participantName ?? '')
  if (!participantName) {
    try {
      participantName = normalizeParticipantName(useMovieVoteRoomSessionStore().participantName ?? '')
    } catch {
      participantName = ''
    }
  }
  if (!participantName) {
    notifyP2P('Enter a name to join.', 'negative')
    throw new Error('Participant name required')
  }

  core.bumpReconnectGeneration()
  teardownSession()
  debugLogger.resetPreroll()

  const suffix = normalizeRoomSuffixInput(rawSuffix)
  if (!isValidRoomSuffix(suffix)) {
    clearRoomPersistence()
    sessionPhase.value = 'idle'
    notifyP2P('Invalid room code', 'negative')
    throw new Error('Invalid room code')
  }

  const st = useMovieVoteStore()
  let stickyResume = false
  try {
    const rs = useMovieVoteRoomSessionStore()
    stickyResume = Boolean(rs.role && rs.suffix && rs.suffix === suffix)
  } catch {
    stickyResume = false
  }
  if (!stickyResume) {
    st.resetSessionSoft()
  }
  st.setMyParticipantName(participantName)
  st.setMyQuorumRequired(true)

  sessionPhase.value = 'connecting'
  sessionSuffix.value = suffix

  try {
    await establishGuestSession(suffix)
  } catch (e) {
    clearRoomPersistence()
    const msg = e instanceof Error ? e.message : String(e)
    teardownSession()
    notifyP2P(msg, 'negative')
    throw e instanceof Error ? e : new Error(msg)
  }
}

/**
 * Ends the session for this tab: clears phase and suffix, then tears down RTDB listeners.
 * Does not reset `nextSeq` or handler bindings — use `session.testExports.js` when reusing
 * one module instance in tests.
 * @returns {void}
 */
export function teardownSession() {
  remoteHostTabVisible.value = true
  destroyWireOnly()
  core.setPhase('idle')
  core.setSuffix(null)
  roomAuthoritySeq.value = 0
}

/** Test-only module instance key for `session.testWireAccess.js`. */
export const MOVIE_VOTE_SESSION_TEST_MODULE_KEY = Symbol('movieVoteSessionTestModuleKey')

registerMovieVoteTestWireAccess(MOVIE_VOTE_SESSION_TEST_MODULE_KEY, () => ({
  core,
  remoteHostTabVisible,
  clearFeatureWireUnsubs,
  resetMovieVoteWireState,
  seedGuestDraft: wireState.seedGuestDraft,
  getGuestDraftReady: wireState.getGuestDraftReady,
  getHostStateBroadcastProbe: () => hostStateBroadcastProbe,
  setHostStateBroadcastProbe: (n) => {
    hostStateBroadcastProbe = n
  },
  getNextSeq: () => nextSeq,
  setNextSeq: (n) => {
    nextSeq = n
  },
  getLastSeenSeq: () => lastSeenSeq,
  setLastSeenSeq: (n) => {
    lastSeenSeq = n
    roomAuthoritySeq.value = n
  },
  getRoomAuthoritySeq: () => roomAuthoritySeq.value,
  emptyHandlers: () => ({
    applyPublicPayload: () => {},
    onWireTeardown: () => {},
  }),
  setHandlers: (h) => {
    handlers = h
  },
}))

function resetLocalStateAfterRoomExit() {
  teardownSession()
  try {
    handlers.onWireTeardown()
  } catch {
    void 0
  }
  try {
    useMovieVoteStore().resetForRoomExit()
  } catch {
    void 0
  }
}

/**
 * Ends the hosted room in RTDB (guests see "host ended") when currently hosting.
 */
function endHostedRoomIfHosting() {
  if (core.isHostRole() && core.getPhase() === 'hosting' && core.getSuffix()) {
    const suffix = core.getSuffix()
    setRtdb(roomChild(suffix, 'ended'), Date.now()).catch(() => {})
    remove(roomChild(suffix, 'hostPing')).catch(() => {})
  }
}

export function leaveSession() {
  core.bumpReconnectGeneration()
  endHostedRoomIfHosting()
  clearRoomPersistence()
  resetLocalStateAfterRoomExit()
}

/**
 * Host-only: end the current room and immediately host a brand-new one with a fresh code,
 * keeping the host's name (no re-prompt). Guests are booted; picks are wiped (ADR 0030).
 * @returns {Promise<{ suffix: string } | null>} null when not hosting
 */
export async function restartHosting() {
  if (!core.isHostRole() || core.getPhase() !== 'hosting') return null
  const store = useMovieVoteStore()
  const participantName = normalizeParticipantName(store.myParticipantName)
  core.bumpReconnectGeneration()
  endHostedRoomIfHosting()
  clearRoomPersistence()
  resetLocalStateAfterRoomExit()
  return startAsHost({ participantName })
}

export function setParticipantQuorumRequired(participantId, required) {
  hostSeatAdmin.setParticipantQuorumRequired(participantId, required)
}

export function removeGuestParticipant(participantId) {
  return hostSeatAdmin.removeGuestParticipant(participantId)
}

export function clearGuestParticipants() {
  return hostSeatAdmin.clearGuestParticipants()
}

export function isMovieVoteP2PSessionActive() {
  return sessionPhase.value === 'hosting' || sessionPhase.value === 'guest_connected'
}

/** Host phase: suggest with preserved picks (skip wipe). */
export function hostPhaseReturnToSuggest() {
  if (!core.isHostRole() || sessionPhase.value !== 'hosting') return false
  const store = useMovieVoteStore()
  store.returnToSuggestPreservePicks()
  for (const [pid, g] of guestDrafts) {
    guestDrafts.set(pid, { ...g, ready: false })
  }
  lastRoomNotice = null
  hostBroadcastState()
  return true
}

/** Host phase: enter voting with ≥2 compiled movies; all seats are voters; skips all-ready gate. */
export function hostPhaseGoVoting() {
  if (!core.isHostRole() || sessionPhase.value !== 'hosting') return false
  const store = useMovieVoteStore()
  /** @type {import('../types.js').MoviePick[]} */
  const allPicks = store.myDraftPicks.map((p) => ({ ...p }))
  for (const [, g] of guestDrafts) {
    for (const p of g.picks) allPicks.push({ ...p })
  }
  const movies = compileBallotMovies(allPicks)
  if (movies.length < MIN_DISTINCT_SUGGESTIONS_FOR_READY) return false
  const orderIds = movies.map((m) => m.publicId)
  const voterIds = [HOST_PARTICIPANT_ID]
  for (const [pid] of guestDrafts) voterIds.push(pid)
  lastRoomNotice = null
  store.setVotingState(movies, orderIds, voterIds)
  hostBroadcastState()
  return true
}

/** Host phase: reopen voting from the existing ballot (results → voting). */
export function hostPhaseReturnToVoting() {
  if (!core.isHostRole() || sessionPhase.value !== 'hosting') return false
  const store = useMovieVoteStore()
  if (store.phase !== 'results') return false
  const movies = store.ballotMovies
  const orderIds = store.ballotOrderIds
  if (!Array.isArray(movies) || !Array.isArray(orderIds)) return false
  if (orderIds.length < MIN_DISTINCT_SUGGESTIONS_FOR_READY) return false
  const voterIds =
    Array.isArray(store.voterIds) && store.voterIds.length > 0
      ? [...store.voterIds]
      : [HOST_PARTICIPANT_ID, ...guestDrafts.keys()]
  store.setVotingState(movies, orderIds, voterIds)
  hostBroadcastState()
  return true
}

/** Host phase: force-finish voting into results. */
export function hostPhaseGoResults() {
  if (!core.isHostRole() || sessionPhase.value !== 'hosting') return false
  const store = useMovieVoteStore()
  if (!forceFinishVoting(store)) return false
  hostBroadcastState()
  return true
}
