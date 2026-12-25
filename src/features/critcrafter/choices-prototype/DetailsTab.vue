<script setup>
// PROTOTYPE (#669). The character's details on the Details tab. Take C edits them here (each field saves as you leave it);
// A and B show them read-only with a pointer to where they are edited.
import { ref, watch } from 'vue'
import { state } from '../editor-prototype/store.js'
import { cx, DETAIL_FIELDS, setDetails } from './choices.js'
import DetailsForm from './DetailsForm.vue'
const draft = ref({ ...state.ch.details })
watch(() => state.ch.details, (d) => { draft.value = { ...d } })
function leave() { if (JSON.stringify(draft.value) !== JSON.stringify(state.ch.details)) setDetails(draft.value) }
import { ro } from '../view-prototype/view.js' // #709
</script>
<template>
  <div class="cc-card q-mb-md" :class="{ 'ep-flash': cx.flash === 'details' }">
    <div class="cc-label">Character</div>
    <div v-if="cx.variant === 'C'" @focusout="leave"><DetailsForm v-model="draft" /></div>
    <template v-else>
      <div v-for="[k, label] in DETAIL_FIELDS.filter(([k]) => state.ch.details[k])" :key="k" class="row no-wrap q-mb-xs"><div class="text-grey-6" style="width:130px">{{ label }}</div><div class="col">{{ state.ch.details[k] }}</div></div>
      <div v-if="!state.ch.details.name" class="text-grey-6">No details yet.</div>
      <div v-if="!ro" class="text-caption text-grey-6 q-mt-sm">{{ cx.variant === 'A' ? 'Edited in the plan: Level 1 › Name and details.' : 'Edited from the name at the top of the sheet.' }}</div>
    </template>
  </div>
</template>
