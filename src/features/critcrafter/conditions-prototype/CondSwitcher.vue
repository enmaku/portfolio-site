<script setup>
// PROTOTYPE (#666). Floating variant switcher (← → keys too). Dev-only route, so never in production.
defineProps({ current: { type: String, required: true } })
defineEmits(['cycle'])
const NAMES = { A: 'Header strip + picker', B: 'Sheet card', C: 'Board tab' }
</script>
<template>
  <div class="ep-switcher row items-center no-wrap">
    <q-btn flat round dense icon="chevron_left" @click="$emit('cycle', -1)" />
    <div class="q-px-sm text-weight-bold">Conditions {{ current }} · {{ NAMES[current] }}</div>
    <q-btn flat round dense icon="chevron_right" @click="$emit('cycle', 1)" />
  </div>
</template>
