<script setup>
// #759: stands where the sheet would be for a character saved by newer rules than this tab has.
import { nav } from '../library/library.js'
const reload = () => location.reload()
</script>
<template>
  <div class="absolute-full column items-center justify-center text-center q-pa-lg" role="alert">
    <q-icon name="update" size="56px" color="grey-6" /><div class="text-h5 q-mt-md">Reload to open this character</div>
    <div class="text-grey-5 q-mt-sm" style="max-width:420px">It was saved with a newer version of CritCrafter than the one open in this tab.</div>
    <div class="row q-gutter-sm q-mt-md"><q-btn unelevated no-caps color="primary" label="Reload" @click="reload" /><q-btn flat no-caps label="Go to my Library" @click="nav.home()" /></div>
  </div>
</template>
