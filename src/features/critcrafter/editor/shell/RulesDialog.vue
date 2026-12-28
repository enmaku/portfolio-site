<script setup>
// The rules text of one entry: `state.reading` is its id, or { category, name }.
import { computed } from 'vue'
import { state, view } from '../store/index.js'
import { rulesText } from '../store/rulesText.js'
const entry = computed(() => (state.reading && view.value ? rulesText(view.value, state.reading) : null))
</script>
<template>
  <q-dialog :aria-label="entry ? `${entry.name}: rules` : 'Rules'" :model-value="!!entry" @hide="state.reading = null">
    <q-card v-if="entry" style="width:560px;max-width:94vw">
      <q-card-section class="row items-center no-wrap q-pb-none">
        <div class="col text-h6">{{ entry.name }}</div>
        <q-chip v-if="entry.cost" dense outline>{{ entry.cost }}</q-chip>
        <q-btn flat round dense icon="close" aria-label="Close" v-close-popup />
      </q-card-section>
      <q-card-section style="max-height:60vh" class="scroll">
        <div v-if="entry.traits.length" class="q-mb-sm"><q-chip v-for="t in entry.traits" :key="t" dense outline size="sm">{{ t }}</q-chip></div>
        <div style="white-space:pre-line">{{ entry.text }}</div>
      </q-card-section>
    </q-card>
  </q-dialog>
</template>
