<script setup>
// #695: first visit: no characters anywhere.
import { lib, nav, newChar, importChar, importFromDisk } from './library.js'
import { imp } from '../importing/imp.js'
import ImpStart from '../importing/ImpStart.vue'
</script>
<template>
  <div class="column items-center text-center q-pa-xl q-mx-auto" style="max-width:560px">
    <q-icon name="badge" size="64px" color="grey-6" />
    <div class="text-h5 q-mt-md">No characters yet</div>
    <div class="text-grey-5 q-mt-sm">Build a Pathfinder 2e character from level 1, or bring one in from a Pathbuilder export.</div>
    <!-- #852: a signed-in user is already past "once you sign in". -->
    <div v-if="lib.signedIn" class="text-grey-5">Characters are saved in the cloud, on every device you sign in on, or in this browser.</div>
    <div v-else class="text-grey-5">Characters are saved in this browser or, once you sign in, in the cloud.</div>
    <div class="row q-gutter-md q-mt-lg justify-center">
      <q-btn unelevated no-caps color="primary" size="lg" icon="note_add" label="New character" @click="newChar()" />
      <q-btn outline no-caps size="lg" icon="file_upload" label="Import from disk" @click="importFromDisk" />
      <q-btn outline no-caps size="lg" icon="upload_file" label="Import from Pathbuilder" @click="importChar">
        <q-menu role="dialog" aria-label="Import from Pathbuilder" v-model="imp.start" no-parent-event anchor="bottom middle" self="top middle" :offset="[0, 6]"><div class="q-pa-md text-left" style="width:440px"><ImpStart /></div></q-menu></q-btn>
    </div>
    <div v-if="!lib.signedIn" class="q-mt-lg text-grey-5">Saved characters in the cloud before? <q-btn flat dense no-caps color="primary" label="Sign in" @click="nav.askSignIn()" /> to see them.</div>
  </div>
</template>
