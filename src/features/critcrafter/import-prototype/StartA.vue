<script setup>
// PROTOTYPE (#698) take A: a small dialog to start.
import { imp, closeStart } from './imp.js'
import ImpStart from './ImpStart.vue'
</script>
<template>
  <q-dialog :model-value="imp.start" @update:model-value="closeStart"><q-card class="tt-dialog-card" style="width:480px">
    <q-card-section class="row items-center"><div class="text-h6">Import from Pathbuilder</div><q-space /><q-btn flat round dense icon="close" aria-label="Close" @click="closeStart" /></q-card-section>
    <q-card-section class="q-pt-none"><ImpStart recent /></q-card-section></q-card></q-dialog>
</template>
