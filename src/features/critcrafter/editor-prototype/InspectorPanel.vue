<script setup>
// Click-any-number breakdown, with the per-stat Override right where you look at the number.
import { ref, computed } from 'vue'
import { state, engine, fmt, addOverride } from './store.js'
const row = computed(() => engine.value.byKey[state.inspect])
const delta = ref(1); const note = ref('')
function add() { addOverride({ stat: row.value.label, delta: Number(delta.value), note: note.value }); note.value = '' }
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
      <q-card-section class="row q-gutter-sm no-wrap items-center">
        <q-input v-model="delta" type="number" dense outlined style="width:72px" label="Delta" />
        <q-input v-model="note" dense outlined class="col" label="Override note" />
        <q-btn color="primary" no-caps label="Override" @click="add" />
      </q-card-section>
    </q-card>
  </q-dialog>
</template>
