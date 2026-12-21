<script setup>
// PROTOTYPE (#667). Floating switcher for the multi-condition takes, plus test loads. Dev-only route.
import { state } from '../editor-prototype/store.js'
defineProps({ current: { type: String, required: true } })
const emit = defineEmits(['cycle', 'load'])
const NAMES = { A: 'Biggest wins', B: 'Split digits', C: 'Winner + dots', D: 'Neutral "multiple"', E: 'Cycle' }
const LOADS = [['tie', 'Tie'], ['stack', 'Stacked'], ['pile', 'Pile-up'], ['rainbow', 'Rainbow'], ['clear', 'Clear']]
const SPEEDS = [{ label: '0.8s', value: 800 }, { label: '1.5s', value: 1500 }, { label: '3s', value: 3000 }]
const BLENDS = [{ label: 'Snap', value: 'snap' }, { label: 'Soft', value: 'soft' }, { label: 'Flowing', value: 'flow' }]
const SPLITS = [{ label: 'Bands', value: 'bands' }, { label: 'Diagonal', value: 'diagonal' }, { label: 'Blend', value: 'blend' }]
</script>
<template>
  <div class="ep-switcher column items-center q-gutter-y-xs" style="border-radius:16px;padding:6px 12px;left:auto;right:100px;transform:none">
    <div class="row items-center no-wrap">
      <q-btn flat round dense icon="chevron_left" @click="emit('cycle', -1)" />
      <div class="q-px-sm text-weight-bold text-center" style="min-width:210px">{{ current }} · {{ NAMES[current] }}</div>
      <q-btn flat round dense icon="chevron_right" @click="emit('cycle', 1)" />
      <q-separator vertical class="q-mx-sm" />
      <q-btn v-for="[k, l] in LOADS" :key="k" flat dense no-caps :label="l" @click="emit('load', k)" />
    </div>
    <div class="row items-center no-wrap q-gutter-x-sm">
      <q-checkbox :dark="false" color="primary" v-model="state.multiOpts.losers" dense label="Count non-stacking" />
      <q-checkbox :dark="false" color="primary" v-model="state.multiOpts.situational" dense label="Mark situational" />
      <q-checkbox :dark="false" color="primary" v-model="state.multiOpts.tip" dense label="Hover names" />
      <q-btn-toggle v-if="current === 'B'" v-model="state.multiOpts.split" dense no-caps unelevated size="sm" :options="SPLITS" />
      <q-btn-toggle v-if="current === 'E'" v-model="state.multiOpts.ms" dense no-caps unelevated size="sm" :options="SPEEDS" />
      <q-btn-toggle v-if="current === 'E'" v-model="state.multiOpts.blend" dense no-caps unelevated size="sm" :options="BLENDS" />
    </div>
  </div>
</template>
