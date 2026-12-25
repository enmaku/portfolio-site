<script setup>
// PROTOTYPE (#695). First visit: no characters anywhere. Shared by the library page (A), the load dialog (B) and home (C).
import { lib, nav, newChar, importChar, importFromDisk } from './library.js'
defineProps({ compact: Boolean })
</script>
<template>
  <div class="column items-center text-center q-pa-xl q-mx-auto" style="max-width:560px">
    <q-icon name="badge" size="64px" color="grey-6" />
    <div class="text-h5 q-mt-md">No characters yet</div>
    <div class="text-grey-5 q-mt-sm">Build a Pathfinder 2e character from level 1, or bring one in from a Pathbuilder export. Characters are saved in this browser or, once you sign in, in the cloud.</div>
    <div class="row q-gutter-md q-mt-lg justify-center">
      <q-btn unelevated no-caps color="primary" size="lg" icon="note_add" label="New character" @click="newChar(); lib.loadOpen = false" />
      <q-btn outline no-caps size="lg" icon="file_upload" label="Import from disk" @click="importFromDisk" />
      <q-btn outline no-caps size="lg" icon="upload_file" label="Import from Pathbuilder" @click="importChar" />
    </div>
    <div v-if="!lib.signedIn && !compact" class="q-mt-lg text-grey-5">Saved characters in the cloud before? <q-btn flat dense no-caps color="primary" label="Sign in" @click="nav.askSignIn()" /> to see them.</div>
  </div>
</template>
