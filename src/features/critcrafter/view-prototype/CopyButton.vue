<script setup>
// PROTOTYPE (#709). Stands where the save button stands. The only save there is.
import { isOwn, askCopy, editOwn } from './view.js'
</script>
<template>
  <q-btn v-if="isOwn" unelevated dense no-caps color="white" text-color="black" icon="edit" label="Edit" class="q-ml-sm q-px-sm" @click="editOwn()" />
  <q-btn v-else unelevated dense no-caps no-wrap color="white" text-color="black" icon="content_copy" label="Save a copy" class="q-ml-sm q-px-sm" @click="askCopy" />
</template>
