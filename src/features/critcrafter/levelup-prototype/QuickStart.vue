<script setup>
// PROTOTYPE (#664) variant C creation: one short form for the big four and a target level, then the planner and the
// level strip take over (open slots shown per level). Pathbuilder's "new character" shape, front-loaded.
import { ref } from 'vue'
import { state, snapshot } from '../editor-prototype/store.js'
import { lv, requestChange } from './build.js'
import { PICKS } from './catalog.js'
const f = ref({ anc: 'Human', her: null, bg: null, cls: null, level: 1 })
const her = () => PICKS.heritage.filter((h) => h.anc === f.value.anc).map((h) => h.name)
function start() {
  const before = snapshot()
  state.batching = true
  for (const k of ['anc', 'her', 'bg', 'cls']) if (f.value[k]) requestChange(state.slots.find((s) => s.id === k), f.value[k], { confirmed: true })
  state.batching = false
  state.history.push({ label: 'Create character', before })
  state.level = f.value.level
  lv.quick = false
}
</script>
<template>
  <q-dialog :model-value="lv.quick" persistent>
    <q-card style="width:440px">
      <q-card-section><div class="text-h6">New character</div><div class="text-caption text-grey-5">The rest is chosen in the planner, level by level.</div></q-card-section>
      <q-card-section class="q-gutter-sm">
        <q-select v-model="f.anc" dense outlined label="Ancestry" :options="PICKS.ancestry.map((a) => a.name)" @update:model-value="f.her = null" />
        <q-select v-model="f.her" dense outlined label="Heritage" :options="her()" />
        <q-select v-model="f.bg" dense outlined label="Background" :options="PICKS.background.map((a) => a.name)" />
        <q-select v-model="f.cls" dense outlined label="Class" :options="PICKS.class.map((a) => a.name)" />
        <div><div class="text-caption text-grey-5">Level {{ f.level }}</div><q-slider v-model="f.level" :min="1" :max="20" :step="1" markers snap label /></div>
      </q-card-section>
      <q-card-actions align="right"><q-btn flat no-caps label="Skip" @click="lv.quick = false" /><q-btn color="primary" no-caps label="Create" :disable="!f.cls" @click="start" /></q-card-actions>
    </q-card>
  </q-dialog>
</template>
