<script setup>
// PROTOTYPE (#664). Floating switcher for the level-up flow takes, plus demo changes that go through the same path as the
// real controls (so variant C asks first). Dev-only route.
import { state } from '../editor-prototype/store.js'
import { lv, requestChange, changeLevel } from './build.js'
defineProps({ current: { type: String, required: true } })
const emit = defineEmits(['cycle'])
const NAMES = { A: 'Planner + attention list', B: 'Guided level-up', C: 'Timeline + consequences first' }
const s = (id) => state.slots.find((x) => x.id === id)
const DEMOS = [
  ['Break a chain', 'Skill increase (L3) from Medicine to Arcana', () => requestChange(s('si3'), 'Arcana')],
  ['Change class', 'Class to Fighter', () => requestChange(s('cls'), 'Fighter')],
  ['Drop a grant', 'Ancestry feat (L1) to Cooperative Nature', () => requestChange(s('af1'), 'Cooperative Nature')],
  ['Level down', 'Two levels down', () => changeLevel(state.level - 2)],
]
</script>
<template>
  <div class="ep-switcher row items-center no-wrap">
    <q-btn flat round dense icon="chevron_left" @click="emit('cycle', -1)" />
    <div class="q-px-sm text-weight-bold text-center" style="min-width:250px">{{ current }} · {{ NAMES[current] }}</div>
    <q-btn flat round dense icon="chevron_right" @click="emit('cycle', 1)" />
    <q-separator vertical class="q-mx-sm" />
    <q-btn v-for="[l, tip, run] in DEMOS" :key="l" flat dense no-caps :label="l" @click="run()"><q-tooltip>{{ tip }}</q-tooltip></q-btn>
    <q-checkbox v-if="current === 'A'" v-model="lv.autoNext" :dark="false" dense color="primary" class="q-ml-sm" label="Accept and next" />
  </div>
</template>
