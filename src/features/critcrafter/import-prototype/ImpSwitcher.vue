<script setup>
// PROTOTYPE (#698). The floating bar: the three ways to match Pathbuilder's number (arrow keys too) and canned ids and files to import. Not part of the design.
import { onMounted, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { imp, USES, FILES, gotFile, submitId, openStart, enterBoosts, items } from './imp.js'
import { lib, goHome } from '../library-prototype/library.js'
import { acct } from '../account-prototype/account.js'
const route = useRoute(); const router = useRouter(); const keys = Object.keys(USES)
function go(d) { router.replace({ query: { ...route.query, use: keys[(keys.indexOf(imp.use) + d + 3) % 3] } }) }
function onKey(e) { if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || e.target.isContentEditable || document.querySelector('.q-dialog, .q-menu')) return; if (e.key === 'ArrowLeft') go(-1); if (e.key === 'ArrowRight') go(1) }
onMounted(() => window.addEventListener('keydown', onKey)); onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
const IDS = [['204815', 'New, with viewer pet choices'], ['118822', 'One you already have'], ['999', 'Not on Pathbuilder'], ['ysolde', 'Not an id']]
function id(v) { if (lib.openId) { goHome(); setTimeout(() => id(v), 500); return } openStart(v); setTimeout(() => submitId(v), 500) }
</script>
<template>
  <div class="ep-switcher row items-center no-wrap">
    <q-btn flat round dense icon="chevron_left" aria-label="Previous option" @click="go(-1)" /><div class="text-weight-bold text-center" style="width:140px">{{ imp.use }} ({{ USES[imp.use] }})</div><q-btn flat round dense icon="chevron_right" aria-label="Next option" @click="go(1)" />
    <q-separator vertical class="q-mx-sm" />
    <q-btn-dropdown flat dense no-caps no-wrap label="Try an id"><q-list dense><q-item v-for="[v, l] in IDS" :key="v" v-close-popup clickable @click="id(v)"><q-item-section>{{ v }}: {{ l }}</q-item-section></q-item></q-list></q-btn-dropdown>
    <q-btn-dropdown flat dense no-caps no-wrap label="Try a file"><q-list dense><q-item v-for="(f, k) in FILES" :key="k" v-close-popup clickable @click="gotFile(k)"><q-item-section>{{ f.label }}</q-item-section></q-item></q-list></q-btn-dropdown>
    <q-btn v-if="items.some((i) => i.group === 'enter' && !i.done)" flat dense no-caps no-wrap label="Fill in the boosts" text-color="deep-orange-8" @click="enterBoosts" />
    <q-btn flat dense no-caps no-wrap :label="acct.net === 'ok' ? 'Online' : 'Offline'" :text-color="acct.net === 'ok' ? undefined : 'deep-orange-8'" @click="acct.net = acct.net === 'ok' ? 'offline' : 'ok'" />
  </div>
</template>
