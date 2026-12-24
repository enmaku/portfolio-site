<script setup>
// PROTOTYPE (#695). Replaces the editor prototype's SyncChip: where the open character lives and whether it is saved,
// the Save button, and the viewer link for cloud characters (#694 items 1, 6).
import { computed } from 'vue'
import { lib, current, save, share, whereLabel } from './library.js'
const st = computed(() => {
  const c = current.value
  if (!c) return null
  if (lib.openId === 'new') return { icon: 'warning', color: 'warning', label: 'Not saved', tip: 'This character has never been saved. Save picks this browser or the cloud.' }
  if (lib.saving) return { icon: 'sync', color: 'grey-5', label: 'Saving…' }
  const where = whereLabel(c.where)
  if (lib.dirty) return { icon: 'edit', color: 'warning', label: 'Unsaved changes', tip: `Autosave is off. Saved ${c.where === 'cloud' ? 'to the cloud' : 'in this browser'}.` }
  return { icon: c.where === 'cloud' ? 'cloud_done' : 'computer', color: 'positive', label: c.where === 'cloud' ? 'Saved to cloud' : 'Saved in this browser', tip: (c.autosave ? 'Autosave is on. ' : 'Autosave is off. ') + where }
})
</script>
<template>
  <div v-if="st" class="row items-center q-gutter-xs no-wrap">
    <q-chip dense outline :color="st.color" :icon="st.icon" :label="st.label"><q-tooltip v-if="st.tip">{{ st.tip }}</q-tooltip></q-chip>
    <q-chip v-if="lib.openId !== 'new'" dense outline :icon="current.autosave ? 'autorenew' : 'block'" :label="current.autosave ? 'Autosave' : 'Autosave off'" clickable class="gt-md" @click="current.autosave = !current.autosave"><q-tooltip>Click to turn Autosave {{ current.autosave ? 'off' : 'on' }}</q-tooltip></q-chip>
    <q-btn v-if="lib.openId === 'new' || lib.dirty" unelevated dense no-caps color="primary" icon="save" label="Save" class="q-px-sm" @click="save()" />
    <q-btn v-if="current.where === 'cloud' && lib.openId !== 'new'" flat dense round icon="link" @click="share(lib.openId)"><q-tooltip>Viewer link</q-tooltip></q-btn>
  </div>
</template>
