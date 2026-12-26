<script setup>
// #669: the character's details on the Details tab, read-only; they are edited in the plan.
import { state, engine } from '../store/index.js'
import { shownDetails } from '../store/plan.js'
import { DETAIL_FIELDS } from './details.js'
import { ro } from '../viewerLink/view.js' // #709
</script>
<template>
  <div class="cc-card q-mb-md">
    <div class="cc-label">Character</div>
      <div v-for="[k, label] in DETAIL_FIELDS.filter(([k]) => shownDetails[k])" :key="k" class="row no-wrap q-mb-xs"><div class="text-grey-6" style="width:130px">{{ label }}</div><div class="col">{{ shownDetails[k] }}</div></div>
      <div v-if="!state.ch.details.name" class="text-grey-6">No details yet.</div>
      <div v-if="engine.languages.length" class="row no-wrap q-mb-xs"><div class="text-grey-6" style="width:130px">Languages</div><div class="col">{{ engine.languages.join(', ') }}</div></div>
      <div v-if="engine.senses.length" class="row no-wrap q-mb-xs"><div class="text-grey-6" style="width:130px">Senses</div><div class="col">{{ engine.senses.join(', ') }}</div></div>
      <div v-if="engine.conditional.length" class="row no-wrap q-mb-xs"><div class="text-grey-6" style="width:130px">Depends on play</div><div class="col"><div v-for="(c, i) in engine.conditional" :key="i">{{ c }}</div></div></div>
      <div v-if="!ro" class="text-caption text-grey-6 q-mt-sm">Edited in the plan: Level 1 › Name and details.</div>
  </div>
</template>
