/**
 * @import '../features/movie-vote/types.js'
 */

import { defineStore, acceptHMRUpdate } from 'pinia'
import {
  clonePick,
  HOST_PARTICIPANT_ID,
  isRankingForBallot,
  pickDedupeKey,
} from '../features/movie-vote/core.js'
import { migrateLegacyPersistedElectionOutcome } from '../features/movie-vote/electionOutcomePersistMigration.js'
import {
  DEFAULT_VOTING_METHOD,
  normalizeVotingMethod,
} from '../features/movie-vote/votingMethod.js'

export const useMovieVoteStore = defineStore('movieVote', {
  state: () => ({
    /** @type {MovieVotePhase} */
    phase: 'suggest',
    /**
     * Vote generation that `myDraftPicks` belongs to. Bumped only when a vote is
     * cleared (`resetToSuggest`), so returning guests can tell stale picks apart
     * from picks for the current nomination round.
     */
    resetEpoch: 0,
    /**
     * Latest `resetEpoch` observed from room authority this page load. `null` until the
     * host's first broadcast arrives, which is what keeps a returning guest from
     * uploading persisted picks before authority has spoken.
     * @type {number | null}
     */
    roomResetEpoch: null,
    /**
     * Room whose vote `resetEpoch` describes. Drafts bound to a different room cannot
     * belong to the current vote, so they never leak across rooms.
     * @type {string | null}
     */
    resetEpochRoom: null,
    /** @type {MoviePick[]} */
    myDraftPicks: [],
    readyToVote: false,
    /** @type {string | null} */
    myParticipantId: null,
    /** Host seat participant name for this room. */
    myParticipantName: '',
    /** Host seat quorum requirement (default on). */
    myQuorumRequired: true,
    /** @type {MovieVoteParticipantSummary[]} */
    participants: [],
    /** @type {BallotMovie[]} */
    ballotMovies: [],
    /** @type {string[]} */
    ballotOrderIds: [],
    /** @type {string[]} */
    myRanking: [],
    myVoteSubmitted: false,
    /** @type {string[]} */
    voterIds: [],
    /** @type {Record<string, string[]>} */
    votesByParticipant: {},
    /** @type {import('../features/movie-vote/electionOutcomeTypes.js').ElectionOutcome | null} */
    electionOutcome: null,
    /** @type {{ submitted: number, total: number } | null} */
    voteProgress: null,
    /** Distinct suggested movies in the room (host-computed; suggest phase). */
    uniqueSuggestedMovieCount: 0,
    /** @type {import('../features/movie-vote/votingMethod.js').VotingMethod} */
    votingMethod: DEFAULT_VOTING_METHOD,
    fullscreenEnabled: false,
    /** Host's Debug mode choice (settings); persisted until turned off. */
    debugModeEnabled: false,
    /** @type {MoviePick[]} */
    othersDraftPicks: [],
  }),

  actions: {
    /** @param {MoviePick} pick */
    addDraftPick(pick) {
      const cloned = clonePick(pick)
      const key = pickDedupeKey(cloned)
      if (!key) return
      if (this.myDraftPicks.some((p) => pickDedupeKey(p) === key)) return
      this.myDraftPicks.push(cloned)
    },

    /** @param {string} localId */
    removeDraftPick(localId) {
      this.myDraftPicks = this.myDraftPicks.filter((p) => p.localId !== localId)
    },

    clearAllDraftPicks() {
      this.myDraftPicks = []
      this.readyToVote = false
    },

    /** @param {MoviePick[]} ordered */
    reorderDraftPicks(ordered) {
      this.myDraftPicks = ordered.map(clonePick)
    },

    setReadyToVote(v) {
      this.readyToVote = Boolean(v)
    },

    setMyParticipantId(id) {
      this.myParticipantId = id
    },

    /** @param {string} name */
    setMyParticipantName(name) {
      this.myParticipantName = typeof name === 'string' ? name.trim() : ''
    },

    /** @param {boolean} required */
    setMyQuorumRequired(required) {
      this.myQuorumRequired = Boolean(required)
    },

    /** @param {MovieVoteParticipantSummary[]} list */
    setParticipants(list) {
      this.participants = list.map((x) => ({
        id: x.id,
        name: typeof x.name === 'string' ? x.name : '',
        quorumRequired: x.quorumRequired !== false,
        ready: Boolean(x.ready),
        pickCount: typeof x.pickCount === 'number' ? x.pickCount : 0,
        online: x.online !== false,
      }))
    },

    /** @param {number} n */
    setUniqueSuggestedMovieCount(n) {
      this.uniqueSuggestedMovieCount =
        typeof n === 'number' && n >= 0 && Number.isFinite(n) ? Math.floor(n) : 0
    },

    /** @param {import('../features/movie-vote/votingMethod.js').VotingMethod} method */
    setVotingMethod(method) {
      if (this.phase !== 'suggest') return
      this.votingMethod = normalizeVotingMethod(method)
    },

    setFullscreenEnabled(value) {
      this.fullscreenEnabled = Boolean(value)
    },

    setDebugModeEnabled(value) {
      this.debugModeEnabled = Boolean(value)
    },

    /**
     * Align local draft picks with the room's vote generation.
     *
     * Picks are only trustworthy for the room they were bound to. Persisted picks
     * carry no binding, and a different room or a higher authority epoch means the
     * vote they belonged to has moved on, so authority wins and they are dropped.
     *
     * @param {number | undefined} incoming
     * @param {string | null} roomSuffix
     * @returns {boolean} true when local picks were dropped as stale
     */
    _adoptAuthorityEpoch(incoming, roomSuffix) {
      const epoch =
        typeof incoming === 'number' && Number.isFinite(incoming) && incoming >= 0
          ? Math.floor(incoming)
          : 0
      this.roomResetEpoch = epoch
      const unboundOrOtherRoom = Boolean(roomSuffix) && this.resetEpochRoom !== roomSuffix
      const stale = unboundOrOtherRoom || epoch > this.resetEpoch
      if (roomSuffix) this.resetEpochRoom = roomSuffix
      if (!stale) return false
      this.resetEpoch = epoch
      this.myDraftPicks = []
      this.readyToVote = false
      return true
    },

    /**
     * Apply host broadcast (guest or host refresh).
     * @param {import('../features/movie-vote/types.js').MovieVotePublicPayload} p
     * @param {{ roomSuffix?: string | null }} [ctx]
     */
    applyPublicPayload(p, ctx = {}) {
      const wasVoting = this.phase === 'voting'
      const wasResults = this.phase === 'results'
      this._adoptAuthorityEpoch(p.resetEpoch, ctx.roomSuffix ?? null)
      this.phase = p.phase
      this.setParticipants(p.participants)
      if (p.phase === 'suggest') {
        this.ballotMovies = []
        this.ballotOrderIds = []
        this.myRanking = []
        this.myVoteSubmitted = false
        this.voterIds = []
        this.votesByParticipant = {}
        this.electionOutcome = null
        this.voteProgress = null
        if (wasVoting || wasResults) {
          this.readyToVote = false
        }
        const picksByParticipant = p.suggestPicksByParticipant
        const selfId = this.myParticipantId
        if (picksByParticipant && typeof picksByParticipant === 'object') {
          /** @type {MoviePick[]} */
          const others = []
          for (const [id, picks] of Object.entries(picksByParticipant)) {
            if (id === selfId) continue
            if (!Array.isArray(picks)) continue
            for (const pick of picks) others.push(clonePick(pick))
          }
          this.othersDraftPicks = others
        } else {
          this.othersDraftPicks = []
        }
        if (wasVoting || wasResults) {
          const selfRow = selfId ? p.participants.find((x) => x.id === selfId) : null
          if (selfRow && selfRow.pickCount === 0) {
            // Start-over / wipe: authority reports no picks for this seat.
            this.myDraftPicks = []
          } else if (
            picksByParticipant &&
            selfId &&
            Array.isArray(picksByParticipant[selfId])
          ) {
            this.myDraftPicks = picksByParticipant[selfId].map(clonePick)
          }
        }
      } else if (p.ballotMovies && p.ballotOrderIds) {
        this.othersDraftPicks = []
        const incomingIds = [...p.ballotOrderIds]
        const prevIds = this.ballotOrderIds
        const ballotChanged =
          prevIds.length !== incomingIds.length || incomingIds.some((id, i) => id !== prevIds[i])

        this.ballotMovies = p.ballotMovies.map((m) => ({ ...m }))
        this.ballotOrderIds = incomingIds

        if (p.phase === 'voting') {
          const enteringVoting = !wasVoting
          if (enteringVoting || ballotChanged) {
            this.myVoteSubmitted = false
          }
          if (!this.myVoteSubmitted) {
            const rankingInvalid = !isRankingForBallot(this.myRanking, incomingIds)
            if (enteringVoting || ballotChanged || rankingInvalid) {
              this.myRanking = [...incomingIds]
            }
          }
        }
      }
      if (p.voteProgress) {
        this.voteProgress = { ...p.voteProgress }
      }
      const electionOutcome = p.electionOutcome ?? p.irvResult ?? null
      this.electionOutcome = electionOutcome
      this.setUniqueSuggestedMovieCount(
        typeof p.uniqueSuggestedMovieCount === 'number' ? p.uniqueSuggestedMovieCount : 0,
      )
      this.votingMethod = normalizeVotingMethod(p.votingMethod)
      const pid = this.myParticipantId
      if (pid) {
        const row = this.participants.find((x) => x.id === pid)
        if (row) this.setReadyToVote(row.ready)
      }
    },

    /** Host / solo: enter voting with compiled ballot */
    setVotingState(movies, orderIds, voterIds) {
      this.phase = 'voting'
      this.ballotMovies = movies.map((m) => ({ ...m }))
      this.ballotOrderIds = [...orderIds]
      this.myRanking = [...orderIds]
      this.myVoteSubmitted = false
      this.voterIds = [...voterIds]
      this.votesByParticipant = {}
      this.electionOutcome = null
      this.voteProgress = { submitted: 0, total: voterIds.length }
      this.uniqueSuggestedMovieCount = 0
    },

    /** @param {string[]} ranking */
    setMyRanking(ranking) {
      if (this.myVoteSubmitted) return
      this.myRanking = [...ranking]
    },

    /**
     * Submit a full ballot ranking. Returns false without mutating when invalid.
     * Host merges locally; guest locks UI until host state confirms.
     * @param {string[]} ranking
     * @returns {boolean}
     */
    submitVote(ranking) {
      if (this.phase !== 'voting' || this.myVoteSubmitted) return false
      if (!isRankingForBallot(ranking, this.ballotOrderIds)) return false

      const pid = this.myParticipantId ?? HOST_PARTICIPANT_ID
      if (pid === HOST_PARTICIPANT_ID) {
        this.submitMyVoteLocal(ranking)
      } else {
        this.myRanking = [...ranking]
        this.markVoteSubmitted()
      }
      return true
    },

    /**
     * Withdraw a submitted ranking so it can be edited again. Keeps `myRanking` so the
     * voter tweaks their order instead of starting over. Host drops its own tally entry;
     * guest unlocks locally and the bridge tells the host.
     * @returns {boolean}
     */
    retractVote() {
      if (this.phase !== 'voting' || !this.myVoteSubmitted) return false
      const pid = this.myParticipantId ?? HOST_PARTICIPANT_ID
      this.myVoteSubmitted = false
      if (pid === HOST_PARTICIPANT_ID) this.removeGuestVote(pid)
      return true
    },

    /**
     * Host: drop one seat's ranking while keeping them a voter.
     * @param {string} participantId
     */
    removeGuestVote(participantId) {
      if (!(participantId in this.votesByParticipant)) return
      const rest = { ...this.votesByParticipant }
      delete rest[participantId]
      this.votesByParticipant = rest
      this._updateVoteProgress()
    },

    /** Host records own vote */
    submitMyVoteLocal(ranking) {
      const pid = this.myParticipantId ?? HOST_PARTICIPANT_ID
      this.votesByParticipant = { ...this.votesByParticipant, [pid]: [...ranking] }
      this.myVoteSubmitted = true
      this.myRanking = [...ranking]
      this._updateVoteProgress()
    },

    /** Guest: lock ballot UI after sending vote (host will confirm via state). */
    markVoteSubmitted() {
      this.myVoteSubmitted = true
    },

    /** Host merges guest vote */
    mergeGuestVote(participantId, ranking) {
      this.votesByParticipant = { ...this.votesByParticipant, [participantId]: [...ranking] }
      this._updateVoteProgress()
    },

    /** Host: permanently remove a departed guest from the current voting state. */
    removeParticipantFromVote(participantId) {
      if (typeof participantId !== 'string' || !participantId) return
      const hadVoter = this.voterIds.includes(participantId)
      const hadVote = participantId in this.votesByParticipant
      if (!hadVoter && !hadVote) return

      this.voterIds = this.voterIds.filter((id) => id !== participantId)
      if (hadVote) {
        const rest = { ...this.votesByParticipant }
        delete rest[participantId]
        this.votesByParticipant = rest
      }
      this._updateVoteProgress()
    },

    _updateVoteProgress() {
      const total = this.voterIds.length
      const submitted = this.voterIds.filter((id) => this.votesByParticipant[id]?.length).length
      this.voteProgress = { submitted, total }
    },

    /** @param {import('../features/movie-vote/electionOutcomeTypes.js').ElectionOutcome} result */
    setElectionOutcome(result) {
      this.phase = 'results'
      this.electionOutcome = result
    },

    resetForRoomExit() {
      this.phase = 'suggest'
      this.readyToVote = false
      this.myDraftPicks = []
      this.myParticipantId = null
      this.myParticipantName = ''
      this.myQuorumRequired = true
      this.participants = []
      this.othersDraftPicks = []
      this.ballotMovies = []
      this.ballotOrderIds = []
      this.myRanking = []
      this.myVoteSubmitted = false
      this.voterIds = []
      this.votesByParticipant = {}
      this.electionOutcome = null
      this.voteProgress = null
      this.uniqueSuggestedMovieCount = 0
      this.votingMethod = DEFAULT_VOTING_METHOD
      this.roomResetEpoch = null
    },

    /**
     * Clears ballot-phase state before joining/resuming a room. Draft picks are
     * the user's personal nominations and are intentionally preserved across
     * joins and refreshes — the host's welcome/state broadcast will bring the
     * rest of the ballot model back into sync.
     */
    resetSessionSoft() {
      this.phase = 'suggest'
      this.readyToVote = false
      this.myParticipantId = null
      this.participants = []
      this.othersDraftPicks = []
      this.ballotMovies = []
      this.ballotOrderIds = []
      this.myRanking = []
      this.myVoteSubmitted = false
      this.voterIds = []
      this.votesByParticipant = {}
      this.electionOutcome = null
      this.voteProgress = null
      this.uniqueSuggestedMovieCount = 0
    },

    /** New vote: back to nominations with empty draft lists. */
    resetToSuggest() {
      this.phase = 'suggest'
      this.readyToVote = false
      this.resetEpoch += 1
      this.roomResetEpoch = this.resetEpoch
      this.myDraftPicks = []
      this.othersDraftPicks = []
      this.ballotMovies = []
      this.ballotOrderIds = []
      this.myRanking = []
      this.myVoteSubmitted = false
      this.voterIds = []
      this.votesByParticipant = {}
      this.electionOutcome = null
      this.voteProgress = null
      this.participants = []
      this.uniqueSuggestedMovieCount = 0
    },

    /** Host phase: return to suggest keeping myDraftPicks; clear ballot/votes/outcome. */
    returnToSuggestPreservePicks() {
      this.phase = 'suggest'
      this.readyToVote = false
      this.othersDraftPicks = []
      this.ballotMovies = []
      this.ballotOrderIds = []
      this.myRanking = []
      this.myVoteSubmitted = false
      this.voterIds = []
      this.votesByParticipant = {}
      this.electionOutcome = null
      this.voteProgress = null
      this.uniqueSuggestedMovieCount = 0
    },
  },

  persist: {
    key: 'portfolio-movie-vote',
    pick: [
      'myDraftPicks',
      'resetEpoch',
      'resetEpochRoom',
      'phase',
      'readyToVote',
      'myParticipantId',
      'ballotMovies',
      'ballotOrderIds',
      'myRanking',
      'myVoteSubmitted',
      'voterIds',
      'votesByParticipant',
      'voteProgress',
      'electionOutcome',
      'votingMethod',
      'fullscreenEnabled',
      'debugModeEnabled',
    ],
    afterHydrate: (ctx) => {
      ctx.store.fullscreenEnabled = ctx.store.fullscreenEnabled === true
      ctx.store.debugModeEnabled = ctx.store.debugModeEnabled === true
      migrateLegacyPersistedElectionOutcome(ctx.store)
    },
  },
})

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useMovieVoteStore, import.meta.hot))
}
