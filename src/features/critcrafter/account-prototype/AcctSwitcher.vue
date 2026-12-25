<script setup>
// PROTOTYPE (#697). The floating bar: demo set-ups only (the take switcher was removed once A was decided). Not part of the design.
import { computed } from 'vue'
import { acct, setUser } from './account.js'
import { lib } from '../library-prototype/library.js'
const WHO = { out: 'Signed out', google: 'Google account', email: 'Email account', unverified: 'Email not confirmed' }
const who = computed(() => (!acct.user ? 'out' : acct.user.provider === 'google' ? 'google' : acct.user.verified ? 'email' : 'unverified'))
const NET = { ok: 'Online', offline: 'Offline', error: 'Cloud failing' }
</script>
<template>
  <div class="ep-switcher row items-center no-wrap">
    <div class="q-px-sm text-weight-bold">Account demo</div><q-separator vertical class="q-mx-sm" />
    <q-btn-dropdown flat dense no-caps no-wrap :label="WHO[who]"><q-list dense><q-item v-for="(l, k) in WHO" :key="k" v-close-popup clickable :active="k === who" @click="setUser(k)"><q-item-section>{{ l }}</q-item-section></q-item></q-list></q-btn-dropdown>
    <q-btn-dropdown flat dense no-caps no-wrap :label="NET[acct.net]" :text-color="acct.net === 'ok' ? undefined : 'deep-orange-8'"><q-list dense><q-item v-for="(l, k) in NET" :key="k" v-close-popup clickable :active="k === acct.net" @click="acct.net = k"><q-item-section>{{ l }}</q-item-section></q-item></q-list></q-btn-dropdown>
    <q-btn flat dense no-caps no-wrap label="Changed elsewhere" :text-color="lib.conflictNext ? 'deep-orange-8' : undefined" @click="lib.conflictNext = !lib.conflictNext"><q-tooltip>The next save of the open character asks Overwrite / Save as copy / Cancel</q-tooltip></q-btn>
  </div>
</template>
