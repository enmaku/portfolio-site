<script setup>
// PROTOTYPE (#669). Floating switcher for the three takes (?ch=A|B|C), with demos that set up each case. Dev-only route.
import { state } from '../editor-prototype/store.js'
import { requestChange, syncGrants } from '../levelup-prototype/build.js'
import { NAMES } from './choices.js'
defineProps({ current: { type: String, required: true } })
const emit = defineEmits(['cycle'])
const s = (id) => state.slots.find((x) => x.id === id)
const DEMOS = [
  ['Take Skill Training', 'General feat (L3) to Skill Training (a choice inside the feat)', () => { requestChange(s('gf3'), 'Skill Training'); syncGrants() }],
  ['Take Assurance', 'Skill feat (L2) to Assurance', () => { requestChange(s('sf2'), 'Assurance'); syncGrants() }],
  ['Level up', 'Up one level: two new spellbook spells', () => { state.level = Math.min(20, state.level + 1) }],
]
</script>
<template>
  <div class="ep-switcher row items-center no-wrap">
    <q-btn flat round dense icon="chevron_left" @click="emit('cycle', -1)" />
    <div class="q-px-sm text-weight-bold text-center" style="min-width:270px">{{ current }} · {{ NAMES[current] }}</div>
    <q-btn flat round dense icon="chevron_right" @click="emit('cycle', 1)" />
    <q-separator vertical class="q-mx-sm" />
    <q-btn v-for="[l, tip, run] in DEMOS" :key="l" flat dense no-caps :label="l" @click="run()"><q-tooltip>{{ tip }}</q-tooltip></q-btn>
  </div>
</template>
