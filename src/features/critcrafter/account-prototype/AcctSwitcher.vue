<script setup>
// PROTOTYPE (#697). The floating bar: takes A/B/C (arrow keys too) and the demo set-ups. Not part of the design.
import { onMounted, onBeforeUnmount, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { acct, setUser, TAKES } from './account.js'
import { lib } from '../library-prototype/library.js'
const route = useRoute(); const router = useRouter()
const keys = Object.keys(TAKES)
function go(d) { acct.open = false; acct.settings = false; router.replace({ query: { ...route.query, acct: keys[(keys.indexOf(acct.take) + d + keys.length) % keys.length] } }) }
function onKey(e) { if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || e.target.isContentEditable || document.querySelector('.q-dialog, .q-menu')) return; if (e.key === 'ArrowLeft') go(-1); if (e.key === 'ArrowRight') go(1) }
onMounted(() => window.addEventListener('keydown', onKey)); onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
const WHO = { out: 'Signed out', google: 'Google account', email: 'Email account', unverified: 'Email not confirmed' }
const who = computed(() => (!acct.user ? 'out' : acct.user.provider === 'google' ? 'google' : acct.user.verified ? 'email' : 'unverified'))
const NET = { ok: 'Online', offline: 'Offline', error: 'Cloud failing' }
</script>
<template>
  <div class="ep-switcher row items-center no-wrap">
    <q-btn flat round dense icon="chevron_left" aria-label="Previous take" @click="go(-1)" /><div class="text-weight-bold text-center" style="width:130px">{{ acct.take }} ({{ TAKES[acct.take] }})</div><q-btn flat round dense icon="chevron_right" aria-label="Next take" @click="go(1)" />
    <q-separator vertical class="q-mx-sm" />
    <q-btn-dropdown flat dense no-caps no-wrap :label="WHO[who]"><q-list dense><q-item v-for="(l, k) in WHO" :key="k" v-close-popup clickable :active="k === who" @click="setUser(k)"><q-item-section>{{ l }}</q-item-section></q-item></q-list></q-btn-dropdown>
    <q-btn-dropdown flat dense no-caps no-wrap :label="NET[acct.net]" :text-color="acct.net === 'ok' ? undefined : 'deep-orange-8'"><q-list dense><q-item v-for="(l, k) in NET" :key="k" v-close-popup clickable :active="k === acct.net" @click="acct.net = k"><q-item-section>{{ l }}</q-item-section></q-item></q-list></q-btn-dropdown>
    <q-btn flat dense no-caps no-wrap label="Changed elsewhere" :text-color="lib.conflictNext ? 'deep-orange-8' : undefined" @click="lib.conflictNext = !lib.conflictNext"><q-tooltip>The next save of the open character asks Overwrite / Save as copy / Cancel</q-tooltip></q-btn>
  </div>
</template>
