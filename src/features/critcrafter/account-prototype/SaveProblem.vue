<script setup>
// PROTOTYPE (#697). Rejected take C's dialog for a failed cloud save (?acct=C). The decision: the save button turns red and its
// menu holds the two ways out (library-prototype/SaveButton.vue).
import { ref, watch } from 'vue'
import { lib, save, saveCopyInBrowser } from '../library-prototype/library.js'
import { acct, netText } from './account.js'
const ask = ref(false)
watch(() => lib.saveFailed, (f) => { ask.value = f && acct.take === 'C' })
</script>
<template>
  <q-dialog v-model="ask">
    <q-card class="tt-dialog-card" style="width:460px"><q-card-section class="text-h6">Couldn't save to the cloud</q-card-section>
      <q-card-section class="q-pt-none">{{ netText }} Your changes are only in this tab until a save goes through.</q-card-section>
      <q-card-actions align="right"><q-btn flat no-caps label="Keep editing" @click="ask = false" /><q-btn flat no-caps label="Save a copy in this browser" @click="ask = false; saveCopyInBrowser()" /><q-btn unelevated no-caps color="primary" label="Retry" @click="ask = false; save()" /></q-card-actions></q-card>
  </q-dialog>
</template>
