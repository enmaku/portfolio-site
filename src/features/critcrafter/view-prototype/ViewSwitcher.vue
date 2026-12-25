<script setup>
// PROTOTYPE (#709). The floating bar: the take (arrow keys too), what the link leads to, who is looking.
import { onMounted, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { acct, setUser } from '../account-prototype/account.js'
import { view, TAKES, LINKS } from './view.js'
const route = useRoute(); const router = useRouter(); const T = Object.keys(TAKES)
// Always back to the shared character, so a take can be judged again after saving a copy.
const go = (o) => { const q = { ...route.query, view: view.link || 'ok', ...o }; delete q.open; router.replace({ query: q }) }
const turn = (d) => go({ ro: T[(T.indexOf(view.take) + d + T.length) % T.length] })
function key(e) { if (e.target.closest?.('input, textarea, [contenteditable], .q-dialog, .q-tab') || e.metaKey || e.ctrlKey || e.altKey) return; if (e.key === 'ArrowLeft') turn(-1); if (e.key === 'ArrowRight') turn(1) }
onMounted(() => window.addEventListener('keydown', key)); onBeforeUnmount(() => window.removeEventListener('keydown', key))
</script>
<template>
  <div class="ep-switcher row items-center no-wrap">
    <q-btn flat dense round icon="chevron_left" aria-label="Previous take" @click="turn(-1)" /><div class="text-weight-bold text-center" style="min-width:170px">{{ view.take }} · {{ TAKES[view.take] }}</div><q-btn flat dense round icon="chevron_right" aria-label="Next take" @click="turn(1)" />
    <q-separator vertical class="q-mx-sm" />
    <q-btn-dropdown flat dense no-caps no-wrap :label="'Link: ' + (LINKS[view.link] || 'none')"><q-list dense><q-item v-for="(l, k) in LINKS" :key="k" v-close-popup clickable :active="view.link === k" @click="go({ view: k })"><q-item-section>{{ l }}</q-item-section></q-item></q-list></q-btn-dropdown>
    <q-btn flat dense no-caps no-wrap :label="acct.user ? 'Signed in' : 'Signed out'" :text-color="acct.user ? undefined : 'deep-orange-8'" @click="setUser(acct.user ? 'out' : 'google')" />
  </div>
</template>
