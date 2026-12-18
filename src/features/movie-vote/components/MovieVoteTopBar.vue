<template>
  <div class="mv-top-bar row items-center no-wrap full-width q-px-sm q-pt-sm q-pb-xs">
    <MovieVoteSyncControl />
    <div class="col text-center text-subtitle1 text-weight-medium ellipsis q-px-xs">
      Movie Vote
      <q-icon v-if="roomDebugLogId" name="bug_report" color="warning" size="18px" class="q-ml-xs">
        <q-tooltip>Debug mode: this room is logging all messages</q-tooltip>
      </q-icon>
    </div>
    <div class="mv-top-bar__end row items-center justify-end no-wrap q-gutter-x-xs">
      <q-btn
        flat
        round
        size="md"
        icon="settings"
        color="grey-5"
        class="mv-top-bar__settings"
        aria-label="Movie vote settings"
      >
        <q-menu anchor="bottom right" self="top right" :offset="[0, 6]">
          <div class="mv-settings-menu q-pa-md" style="min-width: 280px">
            <div class="text-subtitle2 text-weight-medium q-mb-sm">Voting method</div>
            <div class="row items-start no-wrap q-gutter-x-xs">
              <q-select
                v-model="votingMethodModel"
                class="col"
                :options="votingMethodOptions"
                option-value="value"
                option-label="label"
                emit-value
                map-options
                dense
                outlined
                :readonly="settingsModel.votingMethodReadOnly"
                :disable="settingsModel.votingMethodReadOnly"
              />
              <q-btn
                flat
                round
                dense
                type="button"
                icon="info_outline"
                color="grey-6"
                class="mv-settings-menu__method-info"
                aria-label="About voting methods"
                @click.stop="votingMethodHelpOpen = true"
              />
            </div>
            <div v-if="settingsModel.votingMethodReadOnly" class="text-caption text-grey-6 q-mt-sm">
              <template v-if="isGuest">Chosen by the host for this room.</template>
              <template v-else>Locked once voting starts.</template>
            </div>
            <q-separator v-if="settingsModel.showFullscreen" class="q-my-md" />
            <div v-if="settingsModel.showFullscreen">
              <q-toggle v-model="fullscreenModel" color="primary" label="Fullscreen" />
            </div>
            <q-separator class="q-my-md" />
            <div>
              <q-toggle
                v-model="debugModel"
                color="warning"
                label="Debug mode"
                :disable="isGuest || debugBusy"
              />
              <div class="text-caption text-grey-6">
                <template v-if="isGuest">Set by the host for this room.</template>
                <template v-else>
                  Every player in the room logs all messages they send and receive, for tracing bugs
                  later.
                </template>
              </div>
              <div v-if="roomDebugLogId" class="text-caption text-warning q-mt-xs mv-settings-menu__log-id">
                Log: {{ roomDebugLogId }}
              </div>
            </div>
          </div>
        </q-menu>
      </q-btn>
      <q-btn
        flat
        round
        size="md"
        color="grey-5"
        class="mv-top-bar__help"
        aria-label="Help and about"
        @click="helpOpen = true"
      >
        <span class="mv-top-bar__help-glyph">
          <q-icon name="help_outline" />
        </span>
      </q-btn>
    </div>
    <MovieVoteHelpDialog v-model="helpOpen" />
    <MovieVoteVotingMethodHelpDialog v-model="votingMethodHelpOpen" />
  </div>
</template>

<script setup>
import { computed, ref, unref } from 'vue'
import { storeToRefs } from 'pinia'
import { Notify } from 'quasar'
import MovieVoteHelpDialog from './MovieVoteHelpDialog.vue'
import MovieVoteVotingMethodHelpDialog from './MovieVoteVotingMethodHelpDialog.vue'
import MovieVoteSyncControl from './MovieVoteSyncControl.vue'
import { useMovieVoteP2P } from '../composables/useMovieVoteP2P.js'
import { getMovieVoteSettingsModel } from '../settingsModel.js'
import { normalizeVotingMethod, VOTING_METHOD_OPTIONS } from '../votingMethod.js'
import { useMovieVoteStore } from '../../../stores/movieVote.js'
import { useProjectShellBrowserFullscreenChrome } from '../../../layouts/projects/projectShellFullscreenChrome.js'

const helpOpen = ref(false)
const votingMethodHelpOpen = ref(false)
const store = useMovieVoteStore()
const { phase, votingMethod, fullscreenEnabled } = storeToRefs(store)
const { isGuest, isInSession, roomDebugLogId, debugModePreference, setMovieVoteDebugMode } =
  useMovieVoteP2P()
const debugBusy = ref(false)
const fullscreenChromeExposed = useProjectShellBrowserFullscreenChrome()

const settingsModel = computed(() =>
  getMovieVoteSettingsModel({
    isGuest: isGuest.value,
    phase: phase.value,
    fullscreenChromeExposed: unref(fullscreenChromeExposed),
  }),
)
const votingMethodOptions = VOTING_METHOD_OPTIONS

const votingMethodModel = computed({
  get: () => votingMethod.value,
  set: (v) => {
    if (settingsModel.value.votingMethodReadOnly) return
    const next = normalizeVotingMethod(v)
    if (next === votingMethod.value) return
    store.setVotingMethod(next)
  },
})

const fullscreenModel = computed({
  get: () => fullscreenEnabled.value,
  set: (v) => store.setFullscreenEnabled(Boolean(v)),
})

const debugModel = computed({
  get: () => (isInSession.value ? roomDebugLogId.value != null : debugModePreference.value),
  set: (v) => {
    if (isGuest.value || debugBusy.value) return
    debugBusy.value = true
    setMovieVoteDebugMode(Boolean(v))
      .catch(() => {
        Notify.create({ message: 'Could not change debug mode', type: 'negative', position: 'top' })
      })
      .finally(() => {
        debugBusy.value = false
      })
  },
})
</script>

<style scoped>
.mv-top-bar {
  flex-shrink: 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.body--light .mv-top-bar {
  border-bottom-color: rgba(0, 0, 0, 0.08);
}

.mv-top-bar__end {
  flex: 0 0 auto;
}

.mv-top-bar__help-glyph {
  display: inline-flex;
  width: 30px;
  height: 30px;
  align-items: center;
  justify-content: center;
}

.mv-top-bar__help-glyph :deep(.q-icon) {
  font-size: 28px;
}

.mv-settings-menu__log-id {
  font-family: monospace;
  word-break: break-all;
  user-select: all;
}

.mv-settings-menu__method-info {
  flex-shrink: 0;
  min-width: 40px;
  min-height: 40px;
}
</style>
