<script setup>
// PROTOTYPE (#695) take B, "Editor first": there is no library page. The editor always has a character open (the last
// one edited, or a fresh unsaved one), and Pathbuilder's hamburger menu opens this Load Character dialog over it.
// Folders are collapsible groups; each row opens the character in place of the current one.
import { computed } from 'vue'
import { lib, listed, folders, openChar, newChar, importChar, rel, whereLabel, whereIcon, subtitle } from './library.js'
import RowActions from './RowActions.vue'
import EmptyState from './EmptyState.vue'
const groups = computed(() => [...folders.value, ''].map((f) => ({ f, xs: listed.value.filter((c) => c.folder === f) })).filter((g) => g.xs.length || (g.f && !lib.view.search)))
const SORTS = [{ label: 'Last edited', value: 'edited' }, { label: 'Name', value: 'name' }, { label: 'Level', value: 'level' }, { label: 'Class', value: 'cls' }]
function pick(id) { lib.loadOpen = false; if (id !== lib.openId) openChar(id) }
</script>
<template>
  <q-dialog v-model="lib.loadOpen">
    <q-card class="tt-dialog-card column no-wrap" style="width:860px;max-width:94vw;height:80vh">
      <q-card-section class="row items-center no-wrap q-gutter-sm">
        <div class="text-h6">Load character</div><q-space />
        <q-input v-model="lib.view.search" dense outlined clearable placeholder="Search" style="width:220px"><template #prepend><q-icon name="search" /></template></q-input>
        <q-select v-model="lib.view.sort" dense outlined emit-value map-options :options="SORTS" style="width:150px" label="Sort" />
        <q-btn flat round dense icon="close" @click="lib.loadOpen = false" />
      </q-card-section>
      <q-separator />
      <q-scroll-area class="col">
        <EmptyState v-if="!lib.chars.length" compact />
        <q-list v-else>
          <q-expansion-item v-for="g in groups" :key="g.f" default-opened :icon="g.f ? 'folder' : 'inventory_2'" :label="g.f || 'No folder'" :caption="g.xs.length + ' character' + (g.xs.length === 1 ? '' : 's')" header-class="text-weight-medium">
            <q-item v-for="c in g.xs" :key="c.id" clickable :active="c.id === lib.openId" class="q-pl-xl" @click="pick(c.id)">
              <q-item-section avatar><q-avatar color="grey-8" text-color="white" size="36px">{{ c.name[0] }}</q-avatar></q-item-section>
              <q-item-section><q-item-label>{{ c.name }}<span v-if="c.id === lib.openId" class="text-caption text-grey-5"> · open</span></q-item-label><q-item-label caption>{{ subtitle(c) }}</q-item-label></q-item-section>
              <q-item-section side style="width:150px"><q-item-label caption class="row items-center no-wrap"><q-icon :name="whereIcon(c.where)" size="16px" class="q-mr-xs" />{{ whereLabel(c.where) }}</q-item-label><q-item-label caption>{{ rel(c.edited) }}</q-item-label></q-item-section>
              <q-item-section side><RowActions :c="c" /></q-item-section>
            </q-item>
            <q-item v-if="!g.xs.length" class="q-pl-xl text-grey-5"><q-item-section>Empty folder</q-item-section></q-item>
          </q-expansion-item>
        </q-list>
      </q-scroll-area>
      <q-separator />
      <q-card-actions class="q-px-md">
        <div class="text-caption text-grey-5 row items-center no-wrap col"><q-icon name="computer" class="q-mr-xs" />Clearing this browser's site data deletes characters saved in this browser.</div>
        <q-btn outline no-caps icon="upload_file" label="Import from Pathbuilder" @click="importChar" />
        <q-btn unelevated no-caps color="primary" icon="note_add" label="New character" @click="lib.loadOpen = false; newChar()" />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>
