<script setup>
// PROTOTYPE (#695) take C, "Home and tabs": a Home tab of character cards (New and Import first, then every character
// grouped by folder), and every opened character stays open as an in-app tab beside Home, like documents in an
// office app. Switching is a click on a tab; closing is the tab's ×.
import { computed } from 'vue'
import { lib, listed, folders, openChar, newChar, importChar, rel, whereLabel, whereIcon } from './library.js'
import RowActions from './RowActions.vue'
import EmptyState from './EmptyState.vue'
const groups = computed(() => [...folders.value, ''].map((f) => ({ f, xs: listed.value.filter((c) => c.folder === f) })).filter((g) => g.xs.length))
const recent = computed(() => [...lib.chars].sort((a, b) => b.edited - a.edited).slice(0, 4))
const SORTS = [{ label: 'Last edited', value: 'edited' }, { label: 'Name', value: 'name' }, { label: 'Level', value: 'level' }, { label: 'Class', value: 'cls' }]
</script>
<template>
  <q-scroll-area class="absolute-full">
    <div class="q-pa-lg q-mx-auto" style="max-width:1280px">
      <EmptyState v-if="!lib.chars.length" />
      <template v-else>
        <div class="cc-label q-mb-sm">Jump back in</div>
        <div class="lp-grid lp-grid--jump q-mb-lg">
          <div class="cc-card lp-tile lp-tile--action cursor-pointer" @click="newChar()"><q-icon name="note_add" size="36px" color="primary" /><div class="text-subtitle1 q-mt-sm">New character</div></div>
          <div class="cc-card lp-tile lp-tile--action cursor-pointer" @click="importChar"><q-icon name="upload_file" size="36px" /><div class="text-subtitle1 q-mt-sm">Import from Pathbuilder</div></div>
          <div v-for="c in recent" :key="c.id" class="cc-card lp-tile cursor-pointer" @click="openChar(c.id)">
            <div class="row no-wrap items-start"><q-avatar color="grey-8" text-color="white" size="44px">{{ c.name[0] }}</q-avatar><q-space /><q-icon :name="whereIcon(c.where)" color="grey-5"><q-tooltip>{{ whereLabel(c.where) }}</q-tooltip></q-icon></div>
            <div class="text-subtitle1 text-weight-medium q-mt-sm ellipsis">{{ c.name }}</div>
            <div class="text-grey-5">{{ c.cls }} {{ c.level }} · {{ c.ancestry }}</div>
            <div class="text-caption text-grey-6 q-mt-xs">{{ rel(c.edited) }}</div>
          </div>
        </div>
        <div class="row items-center q-gutter-sm q-mb-sm no-wrap">
          <div class="cc-label">All characters</div><q-space />
          <q-input v-model="lib.view.search" dense outlined clearable placeholder="Search" style="width:220px"><template #prepend><q-icon name="search" /></template></q-input>
          <q-select v-model="lib.view.sort" dense outlined emit-value map-options :options="SORTS" style="width:150px" label="Sort" />
        </div>
        <div v-for="g in groups" :key="g.f" class="q-mb-lg">
          <div class="row items-center text-subtitle2 text-grey-4 q-mb-xs"><q-icon :name="g.f ? 'folder' : 'inventory_2'" class="q-mr-xs" />{{ g.f || 'No folder' }}<span class="text-grey-6 q-ml-sm">{{ g.xs.length }}</span></div>
          <div class="lp-grid lp-grid--small">
            <div v-for="c in g.xs" :key="c.id" class="cc-card lp-card cursor-pointer row no-wrap items-center" @click="openChar(c.id)">
              <q-avatar color="grey-8" text-color="white" size="36px" class="q-mr-sm">{{ c.name[0] }}</q-avatar>
              <div class="col" style="min-width:0">
                <div class="text-weight-medium ellipsis">{{ c.name }}<q-badge v-if="lib.openTabs.includes(c.id)" color="grey-7" label="open" class="q-ml-xs" /></div>
                <div class="text-caption text-grey-5 ellipsis">{{ c.cls }} {{ c.level }} · {{ c.ancestry }} · {{ rel(c.edited) }}</div>
              </div>
              <q-icon :name="whereIcon(c.where)" color="grey-5" class="q-mx-xs"><q-tooltip>{{ whereLabel(c.where) }}</q-tooltip></q-icon>
              <RowActions :c="c" />
            </div>
          </div>
        </div>
        <div class="text-caption text-grey-5 row items-center no-wrap"><q-icon name="computer" class="q-mr-xs" />Clearing this browser's site data deletes characters saved in this browser.</div>
      </template>
    </div>
  </q-scroll-area>
</template>
<style scoped>
.lp-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(200px,1fr)); gap:12px }
.lp-grid--jump { grid-template-columns:repeat(6,minmax(0,1fr)) }
.lp-grid--small { grid-template-columns:repeat(auto-fill,minmax(330px,1fr)); gap:8px }
.lp-tile { padding:14px; min-height:150px }
.lp-tile--action { display:flex; flex-direction:column; align-items:center; justify-content:center; border-style:dashed }
.lp-tile:hover, .lp-card:hover { border-color: rgba(255,255,255,.45) }
.lp-card { padding:8px 6px 8px 10px }
</style>
