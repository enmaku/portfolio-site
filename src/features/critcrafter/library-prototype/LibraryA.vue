<script setup>
// PROTOTYPE (#695) take A, "Library page": the editor opens on a full-page character list (Pathbuilder's Load Character,
// grown into a page). Folders on the left, one table of browser and cloud characters, New / Import on top.
// Opening a character swaps the page for the editor; its "Characters" button (and File → Close) comes back here.
import { computed } from 'vue'
import { lib, visible, listed, locked, folders, openChar, newChar, importChar, importFromDisk, rel, whereLabel, whereIcon } from './library.js'
import RowActions from './RowActions.vue'
import EmptyState from './EmptyState.vue'
import { imp } from '../import-prototype/imp.js' // #698
import ImpStart from '../import-prototype/ImpStart.vue'
import { exp, canBackUp, allPicked, pickAll, openBackup, backUp, exportFile } from '../export-prototype/exp.js' // #699
import BackUpAllA from '../export-prototype/BackUpAllA.vue'
import StartC from '../import-prototype/StartC.vue'
const count = (f) => visible.value.filter((c) => f === '*' || c.folder === f).length
const unfiled = computed(() => visible.value.filter((c) => !c.folder).length)
const anyBrowser = computed(() => listed.value.some((c) => c.where === 'browser'))
const SORTS = [{ label: 'Last edited', value: 'edited' }, { label: 'Name', value: 'name' }, { label: 'Level', value: 'level' }, { label: 'Class', value: 'cls' }]
</script>
<template>
  <q-layout container view="hHh LpR fFf" class="absolute-full">
    <q-header elevated>
      <q-toolbar>
        <q-btn flat dense no-caps icon="arrow_back" label="CritCrafter" to="/projects/critcrafter" class="q-mr-sm"><q-tooltip>Back to the CritCrafter viewer</q-tooltip></q-btn>
        <q-toolbar-title class="text-subtitle1">Characters</q-toolbar-title>
      </q-toolbar>
    </q-header>
    <!-- Left panel: Saved filters and the Folders heading stay pinned; only the folder list scrolls (owner, #695). -->
    <q-drawer v-if="lib.chars.length" :model-value="true" side="left" bordered :width="320" :breakpoint="0">
      <div class="column no-wrap fit">
        <q-list dense class="col-auto q-pt-xs">
          <q-item-label header class="cc-label lp-head">Saved</q-item-label>
        <q-item v-for="w in ['*', 'browser', 'cloud']" :key="w" clickable :active="lib.view.where === w" @click="lib.view.where = w">
          <q-item-section avatar><q-icon :name="w === '*' ? 'all_inclusive' : whereIcon(w)" /></q-item-section><q-item-section>{{ w === '*' ? 'Anywhere' : w === 'cloud' ? 'In the cloud' : 'In this browser' }}</q-item-section>
        </q-item>
          <q-separator class="q-mt-xs" />
          <q-item-label header class="cc-label lp-head row items-center no-wrap">Folders<q-space /><q-btn flat round dense size="sm" icon="create_new_folder" aria-label="New folder" @click="lib.dlg = { kind: 'folderName' }"><q-tooltip>New folder</q-tooltip></q-btn></q-item-label>
        </q-list>
        <q-scroll-area class="col" :content-style="{ width: '100%' }" :content-active-style="{ width: '100%' }">
          <q-list dense class="q-pb-md">
          <q-item clickable :active="lib.view.folder === '*'" @click="lib.view.folder = '*'"><q-item-section avatar><q-icon name="inventory_2" /></q-item-section><q-item-section>All characters</q-item-section><q-item-section side>{{ count('*') }}</q-item-section></q-item>
          <q-item v-for="f in folders" :key="f" clickable :active="lib.view.folder === f" class="lp-folder" @click="lib.view.folder = f">
            <q-item-section avatar><q-icon :name="lib.view.folder === f ? 'folder_open' : 'folder'" /></q-item-section>
            <q-item-section style="min-width:0;overflow:hidden"><div class="ellipsis" style="max-width:100%">{{ f }}</div><q-tooltip v-if="f.length > 28">{{ f }}</q-tooltip></q-item-section>
            <q-item-section side class="lp-folder__count">{{ count(f) }}</q-item-section>
            <q-item-section side class="lp-folder__acts"><div class="row no-wrap">
              <q-btn flat round dense size="sm" icon="edit" aria-label="Rename folder" @click.stop="lib.dlg = { kind: 'folderName', old: f }"><q-tooltip>Rename</q-tooltip></q-btn>
              <q-btn flat round dense size="sm" icon="delete" color="negative" aria-label="Delete folder" @click.stop="lib.dlg = { kind: 'folderDel', name: f }"><q-tooltip>Delete folder</q-tooltip></q-btn>
            </div></q-item-section>
          </q-item>
          <q-item v-if="unfiled" clickable :active="lib.view.folder === ''" @click="lib.view.folder = ''"><q-item-section avatar /><q-item-section class="text-grey-5">No folder</q-item-section><q-item-section side>{{ unfiled }}</q-item-section></q-item>
          </q-list>
        </q-scroll-area>
        <div v-if="exp.take === 'A'" class="col-auto"><BackUpAllA /></div>
      </div>
    </q-drawer>
    <q-page-container>
      <!-- The action row stays pinned; the character table scrolls under it (owner, #695). -->
      <q-page class="column no-wrap" :style-fn="(off, h) => ({ height: h - off + 'px', overflow: 'hidden' })">
        <EmptyState v-if="!lib.chars.length" />
        <template v-else>
          <div class="col-auto q-px-lg q-pt-lg q-pb-md" style="max-width:1200px">
            <div class="row items-center q-gutter-sm  no-wrap">
            <q-btn unelevated no-caps color="primary" icon="note_add" label="New character" @click="newChar()" />
            <q-btn outline no-caps icon="file_upload" label="Import from disk" @click="importFromDisk" />
            <q-btn outline no-caps icon="upload_file" label="Import from Pathbuilder" @click="importChar"><!-- #698 take B: a popover on the button -->
              <q-menu v-if="imp.take === 'B'" v-model="imp.start" no-parent-event anchor="bottom left" self="top left" :offset="[0, 6]"><div class="q-pa-md" style="width:440px"><ImpStart recent /></div></q-menu></q-btn>
            <q-btn v-if="exp.take === 'C'" outline no-caps no-wrap icon="file_download" label="Back up" @click="openBackup" /><!-- #699 -->
            <q-space />
            <q-input v-model="lib.view.search" dense outlined clearable placeholder="Search" style="width:240px"><template #prepend><q-icon name="search" /></template></q-input>
            <q-select v-model="lib.view.sort" dense outlined emit-value map-options :options="SORTS" style="width:160px" label="Sort" />
          </div>
          </div>
          <!-- #699 take B: ticking rows brings up what can be done with them. One exports as a character file, several as a backup. -->
          <div v-if="exp.take === 'B' && exp.picked.length" class="col-auto q-px-lg q-pb-md" style="max-width:1200px"><div class="row items-center no-wrap rounded-borders q-px-md q-py-sm bg-grey-9">
            <div>{{ exp.picked.length }} of {{ canBackUp.length }} selected</div><q-space />
            <q-btn unelevated no-caps color="primary" icon="file_download" :label="exp.picked.length === 1 ? 'Export to disk' : `Export ${exp.picked.length} as a backup`" @click="exp.picked.length === 1 ? exportFile(exp.picked[0], 'native') : backUp(exp.picked); exp.picked = []" />
            <q-btn flat round dense icon="close" class="q-ml-sm" aria-label="Clear selection" @click="exp.picked = []" />
          </div></div>
          <StartC v-if="imp.take === 'C'" class="col-auto" />
          <q-scroll-area class="col">
            <div class="q-px-lg q-pb-lg" style="max-width:1200px">
              <q-markup-table flat bordered separator="horizontal" class="cc-card q-pa-none">
                <thead><tr><th v-if="exp.take === 'B'" style="width:1%"><q-checkbox :model-value="allPicked ? true : exp.picked.length ? null : false" dense aria-label="Select all" @update:model-value="pickAll(!allPicked)" /></th><th class="text-left">Name</th><th class="text-left">Class</th><th class="text-left">Ancestry</th><th v-if="lib.view.folder === '*'" class="text-left">Folder</th><th class="text-left">Saved</th><th class="text-left">Last edited</th><th /></tr></thead>
                <tbody>
                  <tr v-for="c in listed" :key="c.id" class="cursor-pointer" :class="{ 'lp-locked': locked(c) }" @click="openChar(c.id)">
                    <td v-if="exp.take === 'B'" @click.stop><q-checkbox v-model="exp.picked" :val="c.id" dense :disable="locked(c)" :aria-label="`Select ${c.name}`" /></td>
                    <td class="text-weight-medium">{{ c.name }}<q-badge v-if="lib.variant === 'C' && lib.openTabs.includes(c.id)" color="grey-7" label="open" class="q-ml-sm" /></td>
                    <td>{{ c.cls }} {{ c.level }}</td>
                    <td>{{ c.ancestry }} <span class="text-grey-5">· {{ c.heritage }}</span></td>
                    <td v-if="lib.view.folder === '*'" class="text-grey-5"><div class="ellipsis" style="max-width:200px">{{ c.folder || '—' }}<q-tooltip v-if="c.folder.length > 24">{{ c.folder }}</q-tooltip></div></td>
                    <td><q-icon :name="whereIcon(c.where)" size="18px" class="q-mr-xs" />{{ whereLabel(c.where) }}</td>
                    <td class="text-grey-5">{{ rel(c.edited) }}</td>
                    <td class="text-right" style="width:1%;white-space:nowrap"><q-btn v-if="locked(c)" flat dense no-caps no-wrap color="primary" icon="login" label="Sign in to open" class="lp-signin" @click.stop="openChar(c.id)" /><RowActions v-else :c="c" /></td>
                  </tr>
                  <tr v-if="!listed.length"><td colspan="8" class="text-center text-grey-5 q-pa-lg">No characters match.</td></tr>
                </tbody>
              </q-markup-table>
              <div v-if="anyBrowser" class="text-caption text-grey-5 q-mt-sm row items-center no-wrap"><q-icon name="computer" class="q-mr-xs" />Characters saved in this browser are deleted if you clear this browser's site data. Move them to the cloud, or export a backup, to keep them safe.</div>
            </div>
          </q-scroll-area>
        </template>
      </q-page>
    </q-page-container>
  </q-layout>
</template>
<style scoped>
/* Section headings in the left panel: tight, not Quasar's 16px header padding (owner). */
.lp-head { padding: 6px 16px 2px; min-height: 0; line-height: 20px }
.lp-folder .lp-folder__acts { display: none }
.lp-folder:hover .lp-folder__acts { display: flex }
.lp-folder:hover .lp-folder__count { display: none }
.lp-locked td, .lp-locked td.text-grey-5, .lp-locked td .text-grey-5 { color: rgba(255,255,255,.34) !important }
.lp-locked td .lp-signin { color: var(--q-primary) !important }
</style>
