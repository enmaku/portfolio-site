<script setup>
// PROTOTYPE (#697). A cloud save that failed. A: a banner over the editor until it saves. C: a dialog, once per failure.
// B has neither: the save button turns red and its menu holds the two ways out (SaveButton.vue).
import { ref, watch } from 'vue'
import { lib, save, saveCopyInBrowser } from '../library-prototype/library.js'
import { acct, netText } from './account.js'
const ask = ref(false)
watch(() => lib.saveFailed, (f) => { ask.value = f && acct.take === 'C' })
</script>
<template>
  <q-banner v-if="acct.take === 'A' && lib.saveFailed && lib.openId" dense inline-actions class="bg-negative text-white">
    <template #avatar><q-icon name="cloud_off" size="22px" /></template>
    Couldn't save to the cloud. {{ netText }} Your changes are only in this tab.
    <template #action><q-btn flat dense no-caps label="Save a copy in this browser" @click="saveCopyInBrowser" /><q-btn flat dense no-caps label="Retry" :loading="lib.saving" @click="save()" /></template>
  </q-banner>
  <q-dialog v-model="ask">
    <q-card class="tt-dialog-card" style="width:460px"><q-card-section class="text-h6">Couldn't save to the cloud</q-card-section>
      <q-card-section class="q-pt-none">{{ netText }} Your changes are only in this tab until a save goes through.</q-card-section>
      <q-card-actions align="right"><q-btn flat no-caps label="Keep editing" @click="ask = false" /><q-btn flat no-caps label="Save a copy in this browser" @click="ask = false; saveCopyInBrowser()" /><q-btn unelevated no-caps color="primary" label="Retry" @click="ask = false; save()" /></q-card-actions></q-card>
  </q-dialog>
</template>
