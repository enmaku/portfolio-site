<script setup>
// (#695, owner's nitpicks). The editor's only file control: a split button at the far right, left of Settings.
// Main part: a floppy disk (Autosave off) or Save Clock (Autosave on, green once saved); a spinner while saving, when the
// main part is disabled but the arrow still opens the menu. The menu: Save, Viewer link, Autosave.
// Everything else (move, folder, export, duplicate, delete) lives in the Library tab only. Close is the tab's ×.
// Icons are SVGs from @quasar/extras/material-symbols-outlined (Save Clock is not in the Material Icons font the site loads).
import { computed } from 'vue'
import { symOutlinedSave, symOutlinedSaveClock, symOutlinedLink, symOutlinedAutorenew } from '@quasar/extras/material-symbols-outlined'
import { netText } from '../account/account.js' // #697
import { lib, current, save, share, saveCopyInBrowser, setAutosave, unfinished, importing, isDraft, STORAGE_TEXT, TABLE_STATE_KEPT } from './library.js'
const isNew = computed(() => isDraft(lib.openId))
const auto = computed(() => !isNew.value && current.value?.autosave)
const where = computed(() => (current.value?.where === 'cloud' ? 'to the cloud' : 'in this browser'))
const inCloud = computed(() => !!lib.saveFailed && current.value?.where === 'cloud')
const why = computed(() => (lib.saveFailed !== 'cloud' ? STORAGE_TEXT[lib.saveFailed] || STORAGE_TEXT.unavailable : lib.signedIn ? netText.value : 'Sign in to save to the cloud.'))
const failure = computed(() => ({ title: inCloud.value ? "Couldn't save to the cloud" : "Couldn't save in this browser", why: why.value }))
const look = computed(() => {
  if (unfinished.value) return { icon: 'lock', color: 'grey-5', tip: `Finish the import to save. ${unfinished.value} left.` } // #698: a click says so too
  if (isNew.value) return { icon: symOutlinedSave, color: 'warning', tip: 'Not saved yet. Save picks this browser or the cloud.' }
  if (lib.saveFailed) return { icon: inCloud.value ? 'cloud_off' : 'error', color: 'white', tip: `${failure.value.title}. ${failure.value.why} Click to retry.` }
  if (importing.value) return { icon: symOutlinedSave, color: 'warning', tip: 'The import is ready to save.' }
  if (lib.dirty && !lib.busy) return { icon: symOutlinedSave, color: 'warning', tip: `Unsaved changes${auto.value ? '' : ' (Autosave is off)'}. Last saved ${where.value}.` }
  if (auto.value) return { icon: symOutlinedSaveClock, color: 'positive', tip: `Autosave is on. Saved ${where.value}.` }
  return { icon: symOutlinedSave, color: undefined, tip: `Saved ${where.value}. Autosave is off; ${TABLE_STATE_KEPT}.` }
})
function toggleAuto() { if (current.value && !isNew.value) setAutosave(current.value, !current.value.autosave) }
import { vRoving } from '../a11y/roving.js'
</script>
<template>
  <q-btn-dropdown v-if="current" split outline dense :disable-main-btn="lib.saving" dropdown-icon="arrow_drop_down" toggle-aria-label="Save options" class="q-ml-sm lp-savebtn" :class="{ 'lp-savebtn--failed': !!lib.saveFailed }" @click="save()">
    <template #label>
      <span class="ep-sr">{{ lib.saving ? 'Saving…' : `Save. ${look.tip}` }}</span><q-spinner v-if="lib.saving" size="22px" />
      <q-icon v-else :name="look.icon" :color="look.color" size="24px" />
      <q-tooltip>{{ lib.saving ? 'Saving…' : look.tip }}</q-tooltip>
    </template>
    <div v-if="lib.saveFailed" class="q-pa-md bg-negative text-white" style="width:300px"><div class="text-weight-medium">{{ failure.title }}</div>{{ failure.why }} Your changes are only in this tab.</div>
    <q-list v-roving role="none" dense style="min-width:220px">
      <q-item v-if="inCloud" v-close-popup role="menuitem" clickable @click="saveCopyInBrowser"><q-item-section avatar><q-icon name="computer" /></q-item-section><q-item-section>Save a copy in this browser</q-item-section></q-item>
      <q-item v-close-popup role="menuitem" clickable :disable="lib.saving || !!unfinished" @click="save()"><q-item-section avatar><q-icon :name="symOutlinedSave" /></q-item-section><q-item-section>{{ lib.saveFailed ? 'Retry' : 'Save' }}<q-item-label v-if="unfinished" caption>After the import is finished</q-item-label></q-item-section><q-item-section side>Ctrl S</q-item-section></q-item>
      <q-item v-close-popup role="menuitem" clickable @click="share(lib.openId)"><q-item-section avatar><q-icon :name="symOutlinedLink" /></q-item-section><q-item-section>Viewer link…</q-item-section></q-item>
      <q-item clickable role="menuitemcheckbox" :aria-checked="!!auto" :disable="isNew" @click="toggleAuto">
        <q-item-section avatar><q-icon :name="symOutlinedAutorenew" /></q-item-section>
        <q-item-section>Autosave<q-item-label v-if="isNew" caption>After the first save</q-item-label><q-item-label v-else caption>Character only: {{ TABLE_STATE_KEPT }}.</q-item-label></q-item-section>
        <q-item-section side inert><q-toggle :model-value="!!auto" dense :disable="isNew" /></q-item-section>
      </q-item>
    </q-list>
  </q-btn-dropdown>
</template>
<style scoped>
/* One bordered control: the outline wraps the save icon and the arrow; the arrow is smaller and narrower. */
.lp-savebtn { border-radius: 6px }
/* #697: a failed cloud save fills the whole control red; a red icon alone was hard to see on the header. */
.lp-savebtn--failed { background: var(--q-negative) }
.lp-savebtn :deep(.q-btn):before { border-color: rgba(255,255,255,.45) }
.lp-savebtn :deep(.q-btn-dropdown__arrow-container) { padding: 0 2px; min-width: 24px }
.lp-savebtn :deep(.q-btn-dropdown__arrow-container .q-icon) { font-size: 16px }
.lp-savebtn :deep(.q-btn:first-child) { padding: 2px 6px }
</style>
