<script setup>
// PROTOTYPE (#699). The floating bar: the three takes (arrow keys too), who is signed in, and the connection. Not part of the design.
import { onMounted, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { exp, TAKES } from './exp.js'
import { acct, setUser } from '../account-prototype/account.js'
const route = useRoute(); const router = useRouter(); const K = Object.keys(TAKES)
const go = (d) => router.replace({ query: { ...route.query, exp: K[(K.indexOf(exp.take) + d + K.length) % K.length] } })
function key(e) {
  if (e.metaKey || e.ctrlKey || e.altKey || ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || e.target.isContentEditable || document.querySelector('.q-menu, .q-dialog')) return
  if (e.key === 'ArrowLeft') go(-1); if (e.key === 'ArrowRight') go(1)
}
onMounted(() => window.addEventListener('keydown', key)); onBeforeUnmount(() => window.removeEventListener('keydown', key))
</script>
<template>
  <div class="ep-switcher row items-center no-wrap">
    <q-btn flat round dense icon="chevron_left" aria-label="Previous take" @click="go(-1)" />
    <div class="q-px-sm text-weight-bold text-center" style="min-width:210px">{{ exp.take }} ({{ TAKES[exp.take] }})</div>
    <q-btn flat round dense icon="chevron_right" aria-label="Next take" @click="go(1)" />
    <q-separator vertical class="q-mx-sm" />
    <q-btn flat dense no-caps no-wrap :label="acct.user ? 'Signed in' : 'Signed out'" :text-color="acct.user ? undefined : 'deep-orange-8'" @click="setUser(acct.user ? 'out' : 'google')" />
    <q-btn flat dense no-caps no-wrap :label="acct.net === 'ok' ? 'Online' : 'Offline'" :text-color="acct.net === 'ok' ? undefined : 'deep-orange-8'" @click="acct.net = acct.net === 'ok' ? 'offline' : 'ok'" />
  </div>
</template>
