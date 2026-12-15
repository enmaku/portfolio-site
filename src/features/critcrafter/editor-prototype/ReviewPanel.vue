<script setup>
import { ref } from 'vue'
import { state, engine, addOverride, removeOverride } from './store.js'
const stat = ref('Armor Class'); const delta = ref(1); const note = ref('')
function add() { addOverride({ stat: stat.value, delta: Number(delta.value), note: note.value }); note.value = '' }
</script>
<template>
  <div>
    <div class="text-subtitle2">Import differences</div>
    <div v-if="!state.diffs.length" class="text-grey-6 q-mb-sm">None. (Only present on an imported character.)</div>
    <q-card v-for="d in state.diffs" :key="d.stat" flat bordered class="q-my-sm"><q-card-section class="q-py-sm"><b>{{ d.stat }}</b>: editor {{ d.engine }}, Pathbuilder {{ d.exported }}<div class="text-caption text-grey-5">{{ d.note }}</div></q-card-section></q-card>
    <div class="text-subtitle2 q-mt-md">Overrides</div>
    <q-list dense><q-item v-for="(o, i) in state.overrides" :key="i"><q-item-section side><q-chip dense color="info" text-color="black">{{ o.delta >= 0 ? '+' : '' }}{{ o.delta }}</q-chip></q-item-section><q-item-section>{{ o.stat }}<q-item-label caption>{{ o.note }}</q-item-label></q-item-section><q-item-section side><q-btn flat round dense icon="delete" @click="removeOverride(i)" /></q-item-section></q-item></q-list>
    <div class="row q-gutter-sm q-mt-xs items-center no-wrap">
      <q-select v-model="stat" dense outlined :options="engine.rows.map((r) => r.label)" style="width:150px" /><q-input v-model="delta" type="number" dense outlined style="width:70px" /><q-input v-model="note" dense outlined class="col" placeholder="note (optional)" /><q-btn color="primary" no-caps label="Add" @click="add" />
    </div>
  </div>
</template>
