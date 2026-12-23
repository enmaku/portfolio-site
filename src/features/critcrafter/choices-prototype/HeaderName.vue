<script setup>
// PROTOTYPE (#669). The character's name at the top of the sheet. Take B: click it to edit the name and other details in a
// dialog. A and C: plain text (A edits it in the plan's first step, C on the Details tab).
import { ref } from 'vue'
import { state } from '../editor-prototype/store.js'
import { cx, setDetails } from './choices.js'
import DetailsForm from './DetailsForm.vue'
const draft = ref(null)
function open() { draft.value = { ...state.ch.details }; cx.detailsOpen = true }
function save() { setDetails(draft.value); cx.detailsOpen = false }
</script>
<template>
  <div>
    <div class="text-caption text-grey-6">Character name</div>
    <div v-if="cx.variant === 'B'" class="text-h6 cursor-pointer ep-editname" :class="{ 'text-grey-6': !state.ch.details.name }" @click="open">{{ state.ch.details.name || 'Click to name your character' }}<q-icon name="edit" size="16px" class="q-ml-xs text-grey-6" /><q-tooltip>Name and details</q-tooltip></div>
    <div v-else class="text-h6" :class="{ 'text-grey-6': !state.ch.details.name }">{{ state.ch.details.name || 'Unnamed character' }}</div>
    <q-dialog v-model="cx.detailsOpen">
      <q-card style="width:640px;max-width:96vw"><q-card-section class="row items-center"><div class="text-h6 col">Name and details</div><q-btn flat round dense icon="close" @click="cx.detailsOpen = false" /></q-card-section>
        <q-card-section class="q-pt-none"><DetailsForm v-if="draft" v-model="draft" /></q-card-section>
        <q-card-actions align="right"><q-btn flat no-caps label="Cancel" @click="cx.detailsOpen = false" /><q-btn unelevated no-caps color="primary" label="Accept" @click="save" /></q-card-actions></q-card>
    </q-dialog>
  </div>
</template>
