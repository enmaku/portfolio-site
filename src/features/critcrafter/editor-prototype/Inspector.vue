<script setup>
// Click-any-number breakdown, with the per-stat Override right where you look at the number.
import { ref, computed } from 'vue'
import { state, engine, fmt, addOverride } from './store.js'
const row = computed(() => engine.value.byKey[state.inspect])
const delta = ref(1); const note = ref('')
function add() { addOverride({ stat: row.value.label, delta: Number(delta.value), note: note.value }); note.value = '' }
</script>
<template>
  <div v-if="row" class="insp">
    <div class="row"><h2 class="grow">{{ row.label }} <b class="accent">{{ row.value }}</b></h2><button class="ghost" @click="state.inspect = null">✕</button></div>
    <div v-for="(l, i) in row.lines" :key="i" class="row" :style="l.override ? 'color:var(--acc2)' : ''"><span style="width:34px;text-align:right">{{ fmt(l.v) }}</span><span class="dim">{{ l.label }}</span></div>
    <div class="row" style="margin-top:10px"><input v-model="delta" type="number" style="width:56px"><input v-model="note" class="grow" placeholder="override note (optional)"><button @click="add">Override</button></div>
  </div>
</template>
