<script setup>
// #669: Lore skills on the sheet's Skills card, under the sixteen skills. They are added in the plan, so here they are read-only.
import { engine, fmt, inspect } from '../store/index.js'
import CondNum from '../conditions/CondNum.vue'
import { vRoving } from '../a11y/roving.js'
import RankDot from './RankDot.vue'
</script>
<template>
  <q-list v-if="engine.lores.length" v-roving role="group" aria-label="Lore skills" dense class="cc-list">
    <q-item v-for="l in engine.lores" :key="l.key" clickable role="button" dense @click="inspect(l.key)">
      <q-item-section avatar><RankDot :rank="l.rank" /></q-item-section>
      <q-item-section side class="ep-num" :class="[l.lines.some((x) => x.override) ? 'text-info' : '']"><CondNum :row="l">{{ fmt(l.value) }}</CondNum></q-item-section>
      <q-item-section><q-item-label>{{ l.label }}</q-item-label><q-item-label caption>from {{ l.from }}</q-item-label></q-item-section>
      <q-item-section side class="text-caption">{{ l.abil }}</q-item-section>
    </q-item>
  </q-list>
</template>
