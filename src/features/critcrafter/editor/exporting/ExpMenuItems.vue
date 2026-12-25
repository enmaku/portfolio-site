<script setup>
// #699: the export and viewer link entries of a library row's menu.
import { openExport, openLink } from './exp.js'
defineProps({ c: { type: Object, required: true } })
</script>
<template>
  <q-item v-close-popup role="menuitem" clickable @click="openExport(c.id)"><q-item-section avatar><q-icon name="file_download" /></q-item-section><q-item-section>Export…</q-item-section></q-item>
  <q-item v-close-popup role="menuitem" clickable @click="openLink(c.id)"><q-item-section avatar><q-icon name="link" /></q-item-section><q-item-section>Viewer link…</q-item-section></q-item>
</template>
