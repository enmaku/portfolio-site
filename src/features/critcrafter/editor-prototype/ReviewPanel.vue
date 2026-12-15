<script setup>
import { state } from './store.js'
</script>
<template>
  <div>
    <div class="text-subtitle2">Import differences</div>
    <div v-if="!state.diffs.length" class="text-grey-6 q-mb-sm">None. (Only present on an imported character.)</div>
    <div v-for="d in state.diffs" :key="d.stat" class="cc-card q-my-sm"><b>{{ d.stat }}</b>: editor {{ d.engine }}, Pathbuilder {{ d.exported }}<div class="text-caption text-grey-5">{{ d.note }}</div></div>
  </div>
</template>
