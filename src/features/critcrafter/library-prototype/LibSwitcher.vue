<script setup>
// PROTOTYPE (#695). Floating switcher for the library takes (arrow keys too) plus demo set-ups. Not part of the design.
import { lib, setData, nav } from './library.js'
defineProps({ current: { type: String, required: true } })
const emit = defineEmits(['cycle'])
const NAMES = { A: 'Library page', B: 'Editor first', C: 'Library and tabs' }
function fromViewer() {
  // The viewer's "Edit" button on one of your own cloud characters (?c=<share key>) lands straight in that character.
  const c = lib.chars.find((x) => x.where === 'cloud')
  if (!c) { nav.notify('No cloud character in this data set'); return }
  lib.signedIn = true; lib.dirty = false; nav.open(c.id)
  nav.notify(`Arrived from the viewer's Edit button on “${c.name}”`, 'info')
}
</script>
<template>
  <div class="ep-switcher row items-center no-wrap">
    <q-btn flat round dense icon="chevron_left" @click="emit('cycle', -1)" />
    <div class="q-px-sm text-weight-bold text-center" style="min-width:170px">Library {{ current }} · {{ NAMES[current] }}</div>
    <q-btn flat round dense icon="chevron_right" @click="emit('cycle', 1)" />
    <q-separator vertical class="q-mx-sm" />
    <q-btn-dropdown flat dense no-caps label="Data"><q-list dense>
      <q-item v-for="[k, l] in [['empty', 'First visit (no characters)'], ['few', 'A few characters'], ['many', 'Forty characters']]" :key="k" v-close-popup clickable @click="setData(k); nav.home()"><q-item-section>{{ l }}</q-item-section></q-item>
    </q-list></q-btn-dropdown>
    <q-btn flat dense no-caps :label="lib.signedIn ? 'Signed in' : 'Signed out'" :icon="lib.signedIn ? 'login' : 'logout'" :text-color="lib.signedIn ? 'teal-8' : 'grey-8'" @click="lib.signedIn = !lib.signedIn"><q-tooltip>Sign in or out (the sign-in screens are #697). Signed out, cloud characters are greyed with Sign in to open.</q-tooltip></q-btn>
    <q-btn flat dense no-caps label="Changed elsewhere" :text-color="lib.conflictNext ? 'deep-orange-8' : undefined" @click="lib.conflictNext = !lib.conflictNext"><q-tooltip>The open character's saved copy was changed in another tab or on another device: the next save asks Overwrite / Save as copy / Cancel</q-tooltip></q-btn>
    <q-btn flat dense no-caps label="From viewer" @click="fromViewer"><q-tooltip>Arrive from the viewer's Edit button on one of your cloud characters</q-tooltip></q-btn>
  </div>
</template>
