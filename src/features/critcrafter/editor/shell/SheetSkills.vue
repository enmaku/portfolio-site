<script setup>
import CondNum from '../conditions/CondNum.vue'
import RankDot from '../plan/RankDot.vue'
import LoreRows from '../plan/LoreRows.vue'
import { engine as e, fmt, inspect } from '../store/index.js'
</script>
<template>
  <div><q-list dense class="cc-list">
    <q-item v-for="sk in e.skills" :key="sk.key" clickable dense @click="inspect(sk.key)">
      <q-item-section avatar><RankDot :rank="sk.rank" /></q-item-section>
      <q-item-section side class="ep-num" :class="[sk.lines.some((l) => l.override) ? 'text-info' : '']"><CondNum :row="sk">{{ fmt(sk.value) }}</CondNum></q-item-section>
      <q-item-section>{{ sk.label }}</q-item-section><q-item-section side class="text-caption">{{ sk.abil }}</q-item-section>
    </q-item>
  </q-list><LoreRows /></div>
</template>
