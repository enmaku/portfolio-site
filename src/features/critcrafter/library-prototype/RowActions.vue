<script setup>
// PROTOTYPE (#695). One character's actions, shared by every library take: Move to folder, Move to cloud / this browser,
// Duplicate, viewer link (cloud only), and the red trash can (final delete, confirmed).
import { lib, move, saveAsCopy, share, exportToDisk, whereLabel } from './library.js'
const props = defineProps({ c: { type: Object, required: true }, dense: Boolean })
const other = () => (props.c.where === 'cloud' ? 'browser' : 'cloud')
</script>
<template>
  <div class="row no-wrap items-center" @click.stop>
    <q-btn flat round dense icon="more_vert" aria-label="More">
      <q-menu anchor="bottom right" self="top right">
        <q-list dense style="min-width:230px">
          <q-item v-close-popup clickable @click="lib.dlg = { kind: 'folder', id: c.id }"><q-item-section avatar><q-icon name="drive_file_move" /></q-item-section><q-item-section>Move to folder…</q-item-section></q-item>
          <q-item v-close-popup clickable @click="move(c.id, other())">
            <q-item-section avatar><q-icon :name="c.where === 'cloud' ? 'computer' : 'cloud_upload'" /></q-item-section>
            <q-item-section>Move to {{ whereLabel(other()).toLowerCase() }}<q-item-label v-if="c.where === 'cloud'" caption>Its viewer link stops working</q-item-label></q-item-section>
          </q-item>
          <q-item v-close-popup clickable @click="saveAsCopy(c.id)"><q-item-section avatar><q-icon name="content_copy" /></q-item-section><q-item-section>Duplicate</q-item-section></q-item>
          <q-item v-close-popup clickable @click="exportToDisk(c.id)"><q-item-section avatar><q-icon name="file_download" /></q-item-section><q-item-section>Export to disk</q-item-section></q-item>
          <q-item v-close-popup clickable @click="share(c.id)"><q-item-section avatar><q-icon name="link" /></q-item-section><q-item-section>Viewer link…</q-item-section></q-item>
        </q-list>
      </q-menu>
    </q-btn>
    <q-btn flat round dense icon="delete" color="negative" aria-label="Delete" @click="lib.dlg = { kind: 'del', id: c.id }"><q-tooltip>Delete</q-tooltip></q-btn>
  </div>
</template>
