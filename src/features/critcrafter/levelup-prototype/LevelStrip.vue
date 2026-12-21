<script setup>
// PROTOTYPE (#664) variant C: a 1-20 level strip on top of the planner. Filled = reached, outlined = planned, a dot for
// open (grey) or flagged (amber) choices at that level. Click a level to see only its choices; from there, make it current.
import { state } from '../editor-prototype/store.js'
import { lv, statusOf, changeLevel } from './build.js'
import { FEATURES } from './catalog.js'
const dot = (L) => { const s = state.slots.filter((x) => x.level === L); return s.some((x) => ['unmet', 'unchecked', 'shaky', 'orphan-empty'].includes(statusOf(x))) ? 'amber' : s.some((x) => statusOf(x) === 'todo') ? 'grey' : null }
const click = (L) => { lv.focus = lv.focus === L ? null : L }
</script>
<template>
  <div class="q-pa-sm">
    <div class="ep-strip">
      <div v-for="L in 20" :key="L" class="ep-strip__cell" :class="{ 'ep-strip__cell--on': L <= state.level, 'ep-strip__cell--cur': L === state.level, 'ep-strip__cell--focus': L === lv.focus }" @click="click(L)">
        {{ L }}<span v-if="dot(L)" class="ep-strip__dot" :style="{ background: dot(L) === 'amber' ? '#ffb300' : '#9e9e9e' }" />
        <q-tooltip>Level {{ L }}{{ L > state.level ? ' (planned)' : '' }}<template v-if="FEATURES[L]?.length">: {{ FEATURES[L].join(', ') }}</template></q-tooltip>
      </div>
    </div>
    <div v-if="lv.focus" class="row items-center q-mt-sm no-wrap">
      <div class="col text-caption text-grey-5">Showing level {{ lv.focus }} only<template v-if="FEATURES[lv.focus]?.length"> · gives {{ FEATURES[lv.focus].join(', ') }}</template></div>
      <q-btn v-if="lv.focus !== state.level" dense flat no-caps size="sm" color="primary" :label="(lv.focus > state.level ? 'Level up to ' : 'Go back to ') + lv.focus" @click="changeLevel(lv.focus)" />
      <q-btn dense flat round size="sm" icon="close" @click="lv.focus = null"><q-tooltip>Show all levels</q-tooltip></q-btn>
    </div>
  </div>
</template>
