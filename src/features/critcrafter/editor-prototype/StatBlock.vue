<script setup>
import { ref } from 'vue'
import { engine, ABILS } from './store.js'
const open = ref(null)
defineProps({ compact: Boolean })
</script>
<template>
  <div>
    <div v-if="!compact" class="row" style="gap:6px;margin-bottom:8px;flex-wrap:wrap">
      <span v-for="a in ABILS" :key="a" class="chip">{{ a }} {{ engine.scores[a] }} ({{ Math.floor((engine.scores[a]-10)/2) >= 0 ? '+' : '' }}{{ Math.floor((engine.scores[a]-10)/2) }})</span>
    </div>
    <template v-for="r in engine.rows" :key="r.key">
      <div class="stat" @click="open = open === r.key ? null : r.key">
        <span>{{ r.label }} <span v-if="r.lines.some(l => l.override)" class="chip acc">override</span></span>
        <b>{{ r.value }}</b>
      </div>
      <div v-if="open === r.key" class="bd">
        <div v-for="(l, i) in r.lines" :key="i" :class="{ ov: l.override }">{{ l.v >= 0 ? '+' : '' }}{{ l.v }}  {{ l.label }}</div>
      </div>
    </template>
  </div>
</template>
