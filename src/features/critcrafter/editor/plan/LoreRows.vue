<script setup>
// #669: Lore skills on the sheet's Skills card, under the sixteen skills. They are added in the plan, so here they are read-only.
import { computed } from 'vue'
import { state, engine, fmt } from '../store/index.js'
import { skillsAt } from './build.js'
import RankDot from './RankDot.vue'
const have = computed(() => skillsAt(state.level))
const rows = computed(() => have.value.lores().map((name) => { const r = have.value.rank(name); return { name, r, v: engine.value.mods.Int + (r ? state.level : 0) + r, from: have.value.from(name) } }))
</script>
<template>
  <q-list dense class="cc-list">
    <q-item v-for="l in rows" :key="l.name" dense>
      <q-item-section avatar><RankDot :rank="l.r" /></q-item-section>
      <q-item-section side class="ep-num">{{ fmt(l.v) }}</q-item-section>
      <q-item-section><q-item-label>{{ l.name }}</q-item-label><q-item-label caption>from {{ l.from }}</q-item-label></q-item-section>
      <q-item-section side class="text-caption">Int</q-item-section>
    </q-item>
  </q-list>
</template>
