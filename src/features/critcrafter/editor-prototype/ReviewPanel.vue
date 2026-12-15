<script setup>
import { ref } from 'vue'
import { state, engine, addOverride, removeOverride } from './store.js'
const stat = ref('Armor Class'); const delta = ref(1); const note = ref('')
function add() { addOverride({ stat: stat.value, delta: Number(delta.value), note: note.value }); note.value = '' }
</script>
<template>
  <div>
    <h2 style="margin-bottom:6px">Import differences</h2>
    <div v-if="!state.diffs.length" class="dim">None. (Only present on an imported character.)</div>
    <div v-for="d in state.diffs" :key="d.stat" class="panel" style="margin-bottom:6px">
      <b>{{ d.stat }}</b>: editor {{ d.engine }}, Pathbuilder {{ d.exported }}<div class="dim">{{ d.note }}</div>
    </div>
    <h2 style="margin-top:12px">Overrides</h2>
    <div v-for="(o, i) in state.overrides" :key="i" class="row" style="margin-bottom:4px">
      <span class="chip acc">{{ o.delta >= 0 ? '+' : '' }}{{ o.delta }}</span><span class="grow">{{ o.stat }} <span class="dim">{{ o.note }}</span></span>
      <button @click="removeOverride(i)">Remove</button>
    </div>
    <div class="row" style="margin-top:6px;flex-wrap:wrap">
      <select v-model="stat"><option v-for="r in engine.rows" :key="r.key">{{ r.label }}</option></select>
      <input v-model="delta" type="number" style="width:60px"><input v-model="note" placeholder="note (optional)" class="grow">
      <button @click="add">Add override</button>
    </div>
  </div>
</template>
