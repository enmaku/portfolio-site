<script setup>
// #695: the Library tab, a full-page character list (Pathbuilder's Load Character, grown into a page). Folders on the left,
// one table of browser and cloud characters, New / Import on top.
import { computed, nextTick, ref } from 'vue'
import { lib, visible, listed, locked, folders, sameFolder, entryOf, saveAsCopy, characterName, openChar, newChar, importChar, importFromDisk, setSearch, rel, classLine, whereLabel, whereIcon } from './library.js'
import { LICENCES_PATH } from '../../licences/notices.js' // #804
import RowActions from './RowActions.vue'
import EmptyState from './EmptyState.vue'
import { imp } from '../importing/imp.js' // #698
import ImpStart from '../importing/ImpStart.vue'
import { moveMany } from '../account/account.js'
import BackUpAll from '../exporting/BackUpAll.vue'
const count = (f) => visible.value.filter((c) => f === '*' || sameFolder(c.folder, f)).length
const unfiled = computed(() => visible.value.filter((c) => !c.folder).length)
const anyBrowser = computed(() => listed.value.some((c) => c.where === 'browser'))
// Ticked rows, as far as they are shown: nothing hidden by the search or a filter is acted on.
const tickable = computed(() => listed.value.filter((c) => !locked(c)).map((c) => c.id))
const picked = computed(() => tickable.value.filter((id) => lib.picked.includes(id)))
const allPicked = computed(() => (!picked.value.length ? false : picked.value.length === tickable.value.length ? true : null))
const pickAll = () => { lib.picked = allPicked.value === true ? [] : [...tickable.value] }
// The ticked ones that aren't there yet, for each of the two places.
const pickedOutside = (where) => picked.value.filter((id) => entryOf(id)?.where !== where)
const movePicked = (where) => { const ids = pickedOutside(where); lib.picked = []; moveMany(ids, where) }
const duplicatePicked = () => { const ids = picked.value; lib.picked = []; saveAsCopy(ids) }
const SORTS = [{ label: 'Last edited', value: 'edited' }, { label: 'Name', value: 'name' }, { label: 'Level', value: 'level' }, { label: 'Class', value: 'cls' }]
import HitButton from '../a11y/HitButton.vue'
import { vRoving } from '../a11y/roving.js'
import { tidySelectListbox } from '../a11y/selectListbox.js'
const sortSel = ref(null)
// #1018: Quasar names its menu the listbox, with a focusable wrapper before the options; the menu is in the DOM one tick after it opens.
const tidySort = () => nextTick(() => tidySelectListbox(sortSel.value?.$el))
</script>
<template>
  <q-layout container view="hHh LpR fFf" class="absolute-full">
    <q-header elevated>
      <q-toolbar>
        <q-btn flat dense no-caps icon="arrow_back" label="CritCrafter" to="/projects/critcrafter" class="q-mr-sm"><q-tooltip>Back to the CritCrafter viewer</q-tooltip></q-btn>
        <q-toolbar-title class="text-subtitle1">Characters</q-toolbar-title>
        <!-- #804: a new tab, so open characters stay as they are. -->
        <q-btn flat dense no-caps label="Licences and credits" :to="LICENCES_PATH" target="_blank" />
      </q-toolbar>
    </q-header>
    <!-- Left panel: Saved filters and the Folders heading stay pinned; only the folder list scrolls (owner, #695). -->
    <q-drawer v-if="lib.chars.length" :model-value="true" side="left" bordered :width="320" :breakpoint="0">
      <div class="column no-wrap fit">
        <q-list v-roving role="group" aria-label="Saved" dense class="col-auto q-pt-xs">
          <q-item-label header class="cc-label lp-head">Saved</q-item-label>
        <q-item v-for="w in ['*', 'browser', 'cloud']" :key="w" clickable role="button" :aria-pressed="lib.view.where === w" :active="lib.view.where === w" @click="lib.view.where = w">
          <q-item-section avatar><q-icon :name="w === '*' ? 'all_inclusive' : whereIcon(w)" /></q-item-section><q-item-section>{{ w === '*' ? 'Anywhere' : w === 'cloud' ? 'In the cloud' : 'In this browser' }}</q-item-section>
        </q-item>
          <q-separator class="q-mt-xs" />
          <q-item-label header class="cc-label lp-head row items-center no-wrap">Folders<q-space /><q-btn flat round dense size="sm" icon="create_new_folder" aria-label="New folder" @click="lib.dlg = { kind: 'folderName' }"><q-tooltip>New folder</q-tooltip></q-btn></q-item-label>
        </q-list>
        <q-scroll-area class="col" :content-style="{ width: '100%' }" :content-active-style="{ width: '100%' }">
          <q-list v-roving role="group" aria-label="Folders" dense class="q-pb-md">
          <q-item clickable role="button" :aria-pressed="lib.view.folder === '*'" :active="lib.view.folder === '*'" @click="lib.view.folder = '*'"><q-item-section avatar><q-icon name="inventory_2" /></q-item-section><q-item-section>All characters</q-item-section><q-item-section side>{{ count('*') }}</q-item-section></q-item>
          <q-item v-for="f in folders" :key="f" clickable role="group" tabindex="-1" :active="sameFolder(lib.view.folder, f)" class="lp-folder ep-hitcard" @click="lib.view.folder = f">
            <q-item-section avatar><q-icon :name="sameFolder(lib.view.folder, f) ? 'folder_open' : 'folder'" /></q-item-section>
            <q-item-section style="min-width:0;overflow:hidden"><HitButton class="ellipsis" style="max-width:100%" :aria-pressed="sameFolder(lib.view.folder, f)" :aria-label="`${f}, ${count(f)}`">{{ f }}</HitButton><q-tooltip v-if="f.length > 28">{{ f }}</q-tooltip></q-item-section>
            <q-item-section side class="lp-folder__count">{{ count(f) }}</q-item-section>
            <q-item-section side class="lp-folder__acts"><div class="row no-wrap">
              <q-btn flat round dense size="sm" icon="edit" :aria-label="`Rename the folder ${f}`" @click.stop="lib.dlg = { kind: 'folderName', old: f }"><q-tooltip>Rename</q-tooltip></q-btn>
              <q-btn flat round dense size="sm" icon="delete" color="negative" :aria-label="`Delete the folder ${f}`" @click.stop="lib.dlg = { kind: 'folderDel', name: f }"><q-tooltip>Delete folder</q-tooltip></q-btn>
            </div></q-item-section>
          </q-item>
          <q-item v-if="unfiled" clickable role="button" :aria-pressed="lib.view.folder === ''" :active="lib.view.folder === ''" @click="lib.view.folder = ''"><q-item-section avatar /><q-item-section class="text-grey-5">No folder</q-item-section><q-item-section side>{{ unfiled }}</q-item-section></q-item>
          </q-list>
        </q-scroll-area>
        <div class="col-auto"><BackUpAll /></div>
      </div>
    </q-drawer>
    <q-page-container>
      <!-- The action row stays pinned; the character table scrolls under it (owner, #695). -->
      <q-page class="column no-wrap" :style-fn="(off, h) => ({ height: h - off + 'px', overflow: 'hidden' })">
        <EmptyState v-if="lib.ready && !lib.chars.length" />
        <template v-else-if="lib.ready">
          <div class="col-auto q-px-lg q-pt-lg q-pb-md" style="max-width:1200px">
            <div class="row items-center q-gutter-sm  no-wrap">
            <q-btn unelevated no-caps color="primary" icon="note_add" label="New character" @click="newChar()" />
            <q-btn outline no-caps icon="file_upload" label="Import from disk" @click="importFromDisk" />
            <q-btn outline no-caps icon="upload_file" label="Import from Pathbuilder" @click="importChar"><!-- #698: a popover on the button -->
              <q-menu role="dialog" aria-label="Import from Pathbuilder" v-model="imp.start" no-parent-event anchor="bottom left" self="top left" :offset="[0, 6]"><div class="q-pa-md" style="width:440px"><ImpStart /></div></q-menu></q-btn>
            <q-space />
            <q-input :model-value="lib.view.search" @update:model-value="setSearch" dense outlined clearable placeholder="Search" aria-label="Search characters" style="width:240px"><template #prepend><q-icon name="search" /></template></q-input>
            <q-select ref="sortSel" v-model="lib.view.sort" dense outlined emit-value map-options :options="SORTS" style="width:160px" label="Sort" @popup-show="tidySort" />
          </div>
          </div>
          <div v-if="picked.length" class="col-auto q-px-lg q-pb-md" style="max-width:1200px"><div class="row items-center no-wrap rounded-borders q-px-md q-py-sm bg-grey-9 lp-selbar">
            <div>{{ picked.length }} selected</div><q-space />
            <q-btn flat no-caps icon="drive_file_move" label="Move to folder" @click="lib.dlg = { kind: 'folder', ids: picked }" />
            <q-btn v-if="pickedOutside('cloud').length" flat no-caps icon="cloud_upload" label="Move to cloud" @click="movePicked('cloud')" />
            <q-btn v-if="pickedOutside('browser').length" flat no-caps icon="computer" label="Move to this browser" @click="movePicked('browser')" />
            <q-btn flat no-caps icon="content_copy" label="Duplicate" @click="duplicatePicked" />
            <q-btn flat no-caps icon="delete" color="negative" label="Delete" @click="lib.dlg = { kind: 'del', ids: picked }" />
            <q-btn flat round dense icon="close" class="q-ml-sm" aria-label="Clear selection" @click="lib.picked = []" />
          </div></div>
          <q-scroll-area class="col">
            <div class="q-px-lg q-pb-lg" style="max-width:1200px">
              <q-markup-table flat bordered separator="horizontal" class="cc-card q-pa-none">
                <thead><tr><th style="width:1%"><q-checkbox :model-value="allPicked" dense aria-label="Select all" :disable="!tickable.length" @update:model-value="pickAll" /></th><th class="text-left">Name</th><th class="text-left">Class</th><th class="text-left">Ancestry</th><th v-if="lib.view.folder === '*'" class="text-left">Folder</th><th class="text-left">Saved</th><th class="text-left">Last edited</th><th><span class="ep-sr">Actions</span></th></tr></thead>
                <tbody v-roving>
                  <tr v-for="c in listed" :key="c.id" data-row class="cursor-pointer ep-hitcard" :class="{ 'lp-locked': locked(c) }" @click="openChar(c.id)">
                    <td @click.stop @keyup.stop><q-checkbox v-model="lib.picked" :val="c.id" dense :disable="locked(c)" :aria-label="`Select ${characterName(c)}`" /></td>
                    <!-- #849: a name has no length limit; capped and short with an ellipsis, as a long folder name is, the other columns stay in view. -->
                    <td class="text-weight-medium"><HitButton class="ellipsis" style="max-width:320px">{{ characterName(c) }}</HitButton><q-badge v-if="lib.openTabs.includes(c.id)" color="grey-7" label="open" class="q-ml-sm" /><q-tooltip v-if="characterName(c).length > 40">{{ characterName(c) }}</q-tooltip></td>
                    <td>{{ classLine(c) }}</td>
                    <td>{{ c.ancestry || '—' }} <span v-if="c.heritage" class="text-grey-5">· {{ c.heritage }}</span></td>
                    <td v-if="lib.view.folder === '*'" class="text-grey-5"><div class="ellipsis" style="max-width:200px">{{ c.folder || '—' }}<q-tooltip v-if="c.folder.length > 24">{{ c.folder }}</q-tooltip></div></td>
                    <td><q-icon :name="whereIcon(c.where)" size="18px" class="q-mr-xs" />{{ whereLabel(c.where) }}</td>
                    <td class="text-grey-5">{{ rel(c.edited) }}</td>
                    <td class="text-right" style="width:1%;white-space:nowrap"><q-btn v-if="locked(c)" flat dense no-caps no-wrap color="primary" icon="login" label="Sign in to open" class="lp-signin" @click.stop="openChar(c.id)" /><RowActions v-else :c="c" /></td>
                  </tr>
                  <tr v-if="!listed.length"><td colspan="9" class="text-center text-grey-5 q-pa-lg">No characters match.</td></tr>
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
/* Hidden, but still there to take the focus. */
.lp-folder .lp-folder__acts { width: 0; padding: 0; overflow: hidden; opacity: 0 }
/* On keyboard focus too, not only on hover. */
.lp-folder:hover .lp-folder__acts, .lp-folder:has(:focus-visible) .lp-folder__acts { width: auto; padding-left: 16px; overflow: visible; opacity: 1 }
.lp-folder:hover .lp-folder__count, .lp-folder:has(:focus-visible) .lp-folder__count { display: none }
.lp-locked td, .lp-locked td.text-grey-5, .lp-locked td .text-grey-5 { color: rgba(255,255,255,.5) !important }
.lp-locked td .lp-signin { color: var(--ep-slate) !important }
</style>
