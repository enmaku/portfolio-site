<script setup>
// PROTOTYPE (#663). Floating layout switcher for the pets prototype (← → keys too). Dev-only route, never in production.
import { state } from '../editor-prototype/store.js'
defineEmits(['cycle'])
const NAMES = { A: 'Pets tab', B: 'Switch creature', C: 'Pet column + builder' }
</script>
<template>
  <div class="ep-switcher row items-center no-wrap">
    <q-btn flat round dense icon="chevron_left" @click="$emit('cycle', -1)" />
    <div class="q-px-sm text-weight-bold">Pets {{ state.petVariant }} · {{ NAMES[state.petVariant] }}</div>
    <q-btn flat round dense icon="chevron_right" @click="$emit('cycle', 1)" />
  </div>
</template>
