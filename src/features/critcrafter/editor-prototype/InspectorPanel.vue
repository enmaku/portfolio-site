<script setup>
// Click-any-number breakdown. Editing a modifier is the pencil icon on the stat itself.
import { computed } from 'vue'
import { state, engine, fmt, editMod } from './store.js'
const row = computed(() => engine.value.byKey[state.inspect])
</script>
<template>
  <q-dialog :model-value="!!row" seamless position="right" @hide="state.inspect = null">
    <q-card v-if="row" style="width:340px" bordered flat class="q-ma-md">
      <q-card-section class="row items-center q-pb-none">
        <div class="text-subtitle1 col">{{ row.label }} <b class="text-primary">{{ row.value }}</b></div>
        <q-btn flat round dense icon="close" v-close-popup />
      </q-card-section>
      <q-card-section class="q-pt-sm">
        <div v-for="(l, i) in row.lines" :key="i" class="row no-wrap" :class="l.override ? 'text-info' : ''"><span class="ep-num">{{ fmt(l.v) }}</span><span class="q-ml-sm text-grey-5">{{ l.label }}</span></div>
      </q-card-section>
      <q-separator />
      <q-card-actions align="right"><q-btn flat no-caps icon="edit" label="Edit modifier" @click="editMod(state.inspect); state.inspect = null" /></q-card-actions>
    </q-card>
  </q-dialog>
</template>
