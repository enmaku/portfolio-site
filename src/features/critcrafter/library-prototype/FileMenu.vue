<script setup>
// PROTOTYPE (#695). The open character's file actions. A and C: a "File" button next to the name. B: Pathbuilder's
// hamburger menu at the far left, which also carries New, Load Character and Import (B has no library page).
import { lib, current, newChar, closeChar, save, saveAsCopy, move, share, importChar, exportChar, whereLabel } from './library.js'
defineProps({ hamburger: Boolean })
const other = () => (current.value?.where === 'cloud' ? 'browser' : 'cloud')
const saved = () => lib.openId && lib.openId !== 'new'
</script>
<template>
  <q-btn v-if="hamburger" flat dense round icon="menu" aria-label="Menu" class="q-mr-xs">
    <q-menu><q-list dense style="min-width:260px"><slot name="items" />
      <q-item v-close-popup clickable @click="newChar()"><q-item-section avatar><q-icon name="note_add" /></q-item-section><q-item-section>New character</q-item-section></q-item>
      <q-item v-close-popup clickable @click="lib.loadOpen = true"><q-item-section avatar><q-icon name="folder_open" /></q-item-section><q-item-section>Load character…</q-item-section></q-item>
      <q-item v-close-popup clickable @click="importChar"><q-item-section avatar><q-icon name="upload_file" /></q-item-section><q-item-section>Import from Pathbuilder…</q-item-section></q-item>
      <q-separator />
      <q-item v-close-popup clickable @click="save()"><q-item-section avatar><q-icon name="save" /></q-item-section><q-item-section>Save</q-item-section><q-item-section side>Ctrl S</q-item-section></q-item>
      <q-item v-close-popup clickable @click="saveAsCopy()"><q-item-section avatar><q-icon name="save_as" /></q-item-section><q-item-section>Save as copy</q-item-section></q-item>
      <q-item v-if="saved()" clickable @click="current.autosave = !current.autosave"><q-item-section avatar><q-icon name="autorenew" /></q-item-section><q-item-section>Autosave</q-item-section><q-item-section side><q-toggle :model-value="current.autosave" dense @update:model-value="(v) => (current.autosave = v)" /></q-item-section></q-item>
      <q-item v-if="saved()" v-close-popup clickable @click="move(lib.openId, other())"><q-item-section avatar><q-icon :name="other() === 'cloud' ? 'cloud_upload' : 'computer'" /></q-item-section><q-item-section>Move to {{ whereLabel(other()).toLowerCase() }}</q-item-section></q-item>
      <q-item v-close-popup clickable @click="lib.dlg = { kind: 'folder', id: lib.openId }"><q-item-section avatar><q-icon name="drive_file_move" /></q-item-section><q-item-section>Move to folder…</q-item-section></q-item>
      <q-separator />
      <q-item v-close-popup clickable @click="exportChar"><q-item-section avatar><q-icon name="file_download" /></q-item-section><q-item-section>Export…</q-item-section></q-item>
      <q-item v-close-popup clickable @click="share(lib.openId)"><q-item-section avatar><q-icon name="link" /></q-item-section><q-item-section>Viewer link…</q-item-section></q-item>
      <q-separator />
      <q-item v-close-popup clickable class="text-negative" @click="lib.dlg = { kind: 'del', id: lib.openId }"><q-item-section avatar><q-icon name="delete" color="negative" /></q-item-section><q-item-section>Delete character</q-item-section></q-item>
    </q-list></q-menu>
  </q-btn>
  <q-btn v-else flat dense no-caps label="File" icon-right="arrow_drop_down" class="q-mx-xs">
    <q-menu><q-list dense style="min-width:260px">
      <q-item v-close-popup clickable @click="save()"><q-item-section avatar><q-icon name="save" /></q-item-section><q-item-section>Save</q-item-section><q-item-section side>Ctrl S</q-item-section></q-item>
      <q-item v-close-popup clickable @click="saveAsCopy()"><q-item-section avatar><q-icon name="save_as" /></q-item-section><q-item-section>Save as copy</q-item-section></q-item>
      <q-item v-if="saved()" clickable @click="current.autosave = !current.autosave"><q-item-section avatar><q-icon name="autorenew" /></q-item-section><q-item-section>Autosave</q-item-section><q-item-section side><q-toggle :model-value="current.autosave" dense @update:model-value="(v) => (current.autosave = v)" /></q-item-section></q-item>
      <q-item v-if="saved()" v-close-popup clickable @click="move(lib.openId, other())"><q-item-section avatar><q-icon :name="other() === 'cloud' ? 'cloud_upload' : 'computer'" /></q-item-section><q-item-section>Move to {{ whereLabel(other()).toLowerCase() }}</q-item-section></q-item>
      <q-item v-close-popup clickable @click="lib.dlg = { kind: 'folder', id: lib.openId }"><q-item-section avatar><q-icon name="drive_file_move" /></q-item-section><q-item-section>Move to folder…</q-item-section></q-item>
      <q-separator />
      <q-item v-close-popup clickable @click="exportChar"><q-item-section avatar><q-icon name="file_download" /></q-item-section><q-item-section>Export…</q-item-section></q-item>
      <q-item v-close-popup clickable @click="share(lib.openId)"><q-item-section avatar><q-icon name="link" /></q-item-section><q-item-section>Viewer link…</q-item-section></q-item>
      <q-separator />
      <q-item v-close-popup clickable @click="closeChar()"><q-item-section avatar><q-icon name="close" /></q-item-section><q-item-section>Close</q-item-section></q-item>
      <q-item v-close-popup clickable class="text-negative" @click="lib.dlg = { kind: 'del', id: lib.openId }"><q-item-section avatar><q-icon name="delete" color="negative" /></q-item-section><q-item-section>Delete character</q-item-section></q-item>
    </q-list></q-menu>
  </q-btn>
</template>
