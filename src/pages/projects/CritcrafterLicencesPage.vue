<script setup>
/**
 * Licences and credits for the CritCrafter editor's rules content, at /projects/critcrafter/licences. The notices are the
 * published text files themselves, so the page can't differ from what ships beside the rules.
 */
import { reactive } from 'vue'
import { LIBRARY_PATH } from '../../features/critcrafter/editor/library/paths.js'
import { NOTICES, loadNotice } from '../../features/critcrafter/licences/notices.js'

const notices = reactive(NOTICES.map((n) => ({ ...n, url: import.meta.env.BASE_URL + n.path, text: '', failed: false })))
async function load(n) {
  n.failed = false
  try {
    n.text = await loadNotice(n.url)
  } catch {
    n.failed = true
  }
}
notices.forEach(load)
const TABLES_LICENCE = 'https://github.com/enmaku/portfolio-site/blob/main/scripts/critcrafter-hand-authored/LICENSE.md'
</script>
<template>
  <q-layout view="hHh lpR fFf">
    <q-header elevated>
      <q-toolbar>
        <q-btn flat dense no-caps icon="arrow_back" label="Characters" :to="LIBRARY_PATH" class="q-mr-sm" />
        <q-toolbar-title class="text-subtitle1">Licences and credits</q-toolbar-title>
      </q-toolbar>
    </q-header>
    <q-page-container>
      <q-page class="q-pa-lg q-mx-auto" style="max-width:860px">
        <p>The rules text and numbers in the CritCrafter editor come from Pathfinder Second Edition books, under two open licences. Every book is credited below, under the licence its rules are used by.</p>
        <h2 class="text-h6 q-mb-xs">Rules data</h2>
        <p>The rules data comes from the <a class="text-light-blue-3" href="https://github.com/foundryvtt/pf2e" target="_blank" rel="noopener">Foundry VTT Pathfinder 2e system</a>, an open project. CritCrafter adds corrections and tables of its own, written from the books. Anyone may reuse them under the <a class="text-light-blue-3" :href="TABLES_LICENCE" target="_blank" rel="noopener">same open licences</a>.</p>
        <h2 class="text-h6 q-mb-xs">Not an official product</h2>
        <p>CritCrafter is an independent project. It is not published, endorsed or approved by Paizo Inc. or Foundry Gaming LLC. Pathfinder is a registered trademark of Paizo Inc.</p>
        <p>These notices have not had a legal review yet.</p>
        <q-card v-for="n in notices" :key="n.license" flat bordered class="q-mt-lg" :data-testid="`cc-notice-${n.license}`">
          <q-card-section class="row items-center no-wrap q-pb-none">
            <h2 class="text-h6 col q-my-none">{{ n.title }}</h2>
            <q-btn flat dense no-caps icon="description" label="Text file" :href="n.url" target="_blank" />
          </q-card-section>
          <q-card-section>
            <div v-if="n.failed">Couldn't load this notice. <q-btn flat dense no-caps color="primary" label="Try again" @click="load(n)" /></div>
            <q-spinner v-else-if="!n.text" size="24px" />
            <div v-else class="text-body2" style="white-space:pre-line;overflow-wrap:anywhere">{{ n.text }}</div>
          </q-card-section>
        </q-card>
      </q-page>
    </q-page-container>
  </q-layout>
</template>
