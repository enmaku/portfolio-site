/**
 * @import '../types.js'
 */

import { computed } from 'vue'
import {
  clearGuestParticipants,
  debugModePreference,
  roomDebugLogId,
  setMovieVoteDebugMode,
  hostPhaseGoResults,
  hostPhaseGoVoting,
  hostPhaseReturnToSuggest,
  hostPhaseReturnToVoting,
  isMovieVoteP2PSessionActive,
  joinRoom,
  leaveSession,
  remoteHostTabVisible,
  removeGuestParticipant,
  restartHosting,
  resumeMovieVoteSessionIfNeeded,
  roomAuthoritySeq,
  sessionPhase,
  sessionSuffix,
  setParticipantQuorumRequired,
  startAsHost,
} from '../p2p/session.js'
import { promptAndJoinRoom } from './movieVoteNameEntry.js'

/**
 * Reactive multiplayer session state and actions (wraps `session.js` refs and exports).
 *
 * @returns {{
 *   phase: import('vue').Ref<MovieVoteSessionPhase>,
 *   suffix: import('vue').Ref<string | null>,
 *   isInSession: import('vue').ComputedRef<boolean>,
 *   isHosting: import('vue').ComputedRef<boolean>,
 *   isGuest: import('vue').ComputedRef<boolean>,
 *   remoteHostTabVisible: typeof remoteHostTabVisible,
 *   startAsHost: typeof startAsHost,
 *   joinRoom: typeof joinRoom,
 *   leaveSession: typeof leaveSession,
 *   restartHosting: typeof restartHosting,
 *   resumeMovieVoteSessionIfNeeded: typeof resumeMovieVoteSessionIfNeeded,
 *   setParticipantQuorumRequired: typeof setParticipantQuorumRequired,
 *   removeGuestParticipant: typeof removeGuestParticipant,
 *   clearGuestParticipants: typeof clearGuestParticipants,
 *   hostPhaseReturnToSuggest: typeof hostPhaseReturnToSuggest,
 *   hostPhaseReturnToVoting: typeof hostPhaseReturnToVoting,
 *   hostPhaseGoVoting: typeof hostPhaseGoVoting,
 *   hostPhaseGoResults: typeof hostPhaseGoResults,
 *   promptAndJoinRoom: typeof promptAndJoinRoom,
 *   roomAuthoritySeq: typeof roomAuthoritySeq,
 *   roomDebugLogId: typeof roomDebugLogId,
 *   debugModePreference: typeof debugModePreference,
 *   setMovieVoteDebugMode: typeof setMovieVoteDebugMode,
 * }}
 */
export function useMovieVoteP2P() {
  const isInSession = computed(() => isMovieVoteP2PSessionActive())
  const isHosting = computed(() => sessionPhase.value === 'hosting')
  const isGuest = computed(() => sessionPhase.value === 'guest_connected')

  return {
    phase: sessionPhase,
    suffix: sessionSuffix,
    isInSession,
    isHosting,
    isGuest,
    remoteHostTabVisible,
    startAsHost,
    joinRoom,
    leaveSession,
    restartHosting,
    resumeMovieVoteSessionIfNeeded,
    setParticipantQuorumRequired,
    removeGuestParticipant,
    clearGuestParticipants,
    hostPhaseReturnToSuggest,
    hostPhaseReturnToVoting,
    hostPhaseGoVoting,
    hostPhaseGoResults,
    promptAndJoinRoom,
    roomAuthoritySeq,
    roomDebugLogId,
    debugModePreference,
    setMovieVoteDebugMode,
  }
}
