<script setup>
// PROTOTYPE (#699). The export and viewer link entries of a library row's menu, per take.
import { computed } from 'vue'
import NoPbPill from '../editor-prototype/NoPbPill.vue'
import { exp, losses, openExport, openLink, exportFile, copyLink, visit } from './exp.js'
const props = defineProps({ c: { type: Object, required: true } })
const n = computed(() => losses(props.c).length)
</script>
<template>
  <template v-if="exp.take === 'A'">
    <q-item v-close-popup clickable @click="openExport(c.id)"><q-item-section avatar><q-icon name="file_download" /></q-item-section><q-item-section>Export…</q-item-section></q-item>
    <q-item v-close-popup clickable @click="openLink(c.id)"><q-item-section avatar><q-icon name="link" /></q-item-section><q-item-section>Viewer link…</q-item-section></q-item>
  </template>
  <template v-else-if="exp.take === 'B'">
    <q-item clickable><q-item-section avatar><q-icon name="file_download" /></q-item-section><q-item-section>Export to disk</q-item-section><q-item-section side><q-icon name="keyboard_arrow_right" /></q-item-section>
      <q-menu anchor="top end" self="top start"><q-list dense style="min-width:210px">
        <q-item v-close-popup="2" clickable @click="exportFile(c.id, 'native')"><q-item-section>CritCrafter file</q-item-section></q-item>
        <q-item v-close-popup="2" clickable @click="exportFile(c.id, 'pb')"><q-item-section><div class="row items-center no-wrap">Pathbuilder JSON<NoPbPill v-if="n" :tip="`${n} thing${n === 1 ? '' : 's'} on this character will be left out or simplified.`" /></div></q-item-section></q-item>
      </q-list></q-menu></q-item>
    <q-item v-if="c.where === 'cloud'" clickable><q-item-section avatar><q-icon name="link" /></q-item-section><q-item-section>Viewer link</q-item-section><q-item-section side><q-icon name="keyboard_arrow_right" /></q-item-section>
      <q-menu anchor="top end" self="top start"><q-list dense style="min-width:180px">
        <q-item v-close-popup="2" clickable @click="copyLink(c)"><q-item-section>Copy link</q-item-section></q-item>
        <q-item v-close-popup="2" clickable @click="visit"><q-item-section>Open</q-item-section></q-item>
        <q-item v-close-popup="2" clickable @click="exp.renew = c.id"><q-item-section>New link…</q-item-section></q-item>
      </q-list></q-menu></q-item>
    <q-item v-else v-close-popup clickable @click="openLink(c.id)"><q-item-section avatar><q-icon name="link" /></q-item-section><q-item-section>Viewer link…</q-item-section></q-item>
  </template>
  <q-item v-else v-close-popup clickable @click="openExport(c.id)"><q-item-section avatar><q-icon name="share" /></q-item-section><q-item-section>Share and export…</q-item-section></q-item>
</template>
