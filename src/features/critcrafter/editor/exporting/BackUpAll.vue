<script setup>
// #699: Back up all, pinned under the folder list. It downloads at once; signed out it says first what it can't reach.
import { ref } from 'vue'
import { nav } from '../library/library.js'
import { canBackUp, lockedCount, backUp } from './exp.js'
const ask = ref(false)
const go = () => { ask.value = false; backUp(canBackUp.value.map((c) => c.id)) }
const signIn = () => { ask.value = false; if (nav.cloudGate(go, 'Sign in to back up your cloud characters too.')) go() }
</script>
<template>
  <q-separator />
  <q-btn flat no-caps align="left" icon="file_download" label="Back up all characters" class="full-width q-py-sm" @click="lockedCount ? (ask = true) : go()"><q-tooltip>Downloads one file with every character. Import from disk restores it.</q-tooltip></q-btn>
  <q-dialog aria-label="Back up all characters" v-model="ask"><q-card class="tt-dialog-card" style="width:460px">
    <q-card-section class="text-h6">Back up without your cloud characters?</q-card-section>
    <q-card-section class="q-pt-none">You're signed out, so the backup can only hold the {{ canBackUp.length }} saved in this browser. {{ lockedCount }} in the cloud would be missing.</q-card-section>
    <q-card-actions align="right"><q-btn flat no-caps label="Cancel" @click="ask = false" /><q-btn flat no-caps :label="`Back up ${canBackUp.length}`" :disable="!canBackUp.length" @click="go" /><q-btn unelevated no-caps color="primary" label="Sign in" @click="signIn" /></q-card-actions>
  </q-card></q-dialog>
</template>
