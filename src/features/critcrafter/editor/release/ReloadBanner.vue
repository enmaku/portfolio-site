<script setup>
// #759: a tab that is out of date is asked to reload, never reloaded by itself.
import { release } from './release.js'
const reload = () => location.reload()
</script>
<template>
  <div role="status">
    <q-banner v-if="release.available" dense inline-actions class="bg-grey-9 text-white">
      <template #avatar><q-icon name="update" color="warning" /></template>
      A new version of the editor is available.
      <template #action><q-btn flat dense no-caps color="warning" label="Reload" @click="reload" /></template>
    </q-banner>
  </div>
</template>
