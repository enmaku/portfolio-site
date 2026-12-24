<script setup>
// PROTOTYPE (#695, owner's nitpicks). The editor's only file control: a split button at the far right, left of Settings.
// Main part: a floppy disk (Autosave off) or Save Clock (Autosave on, green once saved); a spinner while saving, when the
// main part is disabled but the arrow still opens the menu. The menu: Save, Save as copy, Autosave.
// Everything else (move, folder, export, viewer link, delete) lives in the Library tab only. Close is the tab's ×.
// Icons are SVGs from @quasar/extras/material-symbols-outlined (Save Clock is not in the Material Icons font the site loads).
import { computed } from 'vue'
import { symOutlinedSave, symOutlinedSaveClock, symOutlinedSaveAs, symOutlinedAutorenew } from '@quasar/extras/material-symbols-outlined'
import { lib, current, save, saveAsCopy } from './library.js'
const isNew = computed(() => lib.openId === 'new')
const auto = computed(() => !isNew.value && current.value?.autosave)
const where = computed(() => (current.value?.where === 'cloud' ? 'to the cloud' : 'in this browser'))
const look = computed(() => {
  if (isNew.value) return { icon: symOutlinedSave, color: 'warning', tip: 'Not saved yet. Save picks this browser or the cloud.' }
  if (lib.dirty) return { icon: symOutlinedSave, color: 'warning', tip: `Unsaved changes (Autosave is off). Last saved ${where.value}.` }
  if (auto.value) return { icon: symOutlinedSaveClock, color: 'positive', tip: `Autosave is on. Saved ${where.value}.` }
  return { icon: symOutlinedSave, color: undefined, tip: `Saved ${where.value}. Autosave is off.` }
})
function toggleAuto() { if (current.value && !isNew.value) current.value.autosave = !current.value.autosave }
</script>
<template>
  <q-btn-dropdown v-if="current" split flat dense :disable-main-btn="lib.saving" dropdown-icon="arrow_drop_down" class="q-ml-sm" @click="save()">
    <template #label>
      <q-spinner v-if="lib.saving" size="22px" />
      <q-icon v-else :name="look.icon" :color="look.color" size="24px" />
      <q-tooltip>{{ lib.saving ? 'Saving…' : look.tip }}</q-tooltip>
    </template>
    <q-list dense style="min-width:220px">
      <q-item v-close-popup clickable :disable="lib.saving" @click="save()"><q-item-section avatar><q-icon :name="symOutlinedSave" /></q-item-section><q-item-section>Save</q-item-section><q-item-section side>Ctrl S</q-item-section></q-item>
      <q-item v-close-popup clickable @click="saveAsCopy()"><q-item-section avatar><q-icon :name="symOutlinedSaveAs" /></q-item-section><q-item-section>Save as copy</q-item-section></q-item>
      <q-item clickable :disable="isNew" @click="toggleAuto">
        <q-item-section avatar><q-icon :name="symOutlinedAutorenew" /></q-item-section>
        <q-item-section>Autosave<q-item-label v-if="isNew" caption>After the first save</q-item-label></q-item-section>
        <q-item-section side><q-toggle :model-value="!!auto" dense :disable="isNew" @update:model-value="toggleAuto" /></q-item-section>
      </q-item>
    </q-list>
  </q-btn-dropdown>
</template>
