<script setup>
// PROTOTYPE (#699). Demo buttons: who is signed in, and the connection. Take A is decided, so the take switcher is gone (?exp=B|C still works).
import { acct, setUser } from '../account-prototype/account.js'
</script>
<template>
  <div class="ep-switcher row items-center no-wrap">
    <q-btn flat dense no-caps no-wrap :label="acct.user ? 'Signed in' : 'Signed out'" :text-color="acct.user ? undefined : 'deep-orange-8'" @click="setUser(acct.user ? 'out' : 'google')" />
    <q-btn flat dense no-caps no-wrap :label="acct.net === 'ok' ? 'Online' : 'Offline'" :text-color="acct.net === 'ok' ? undefined : 'deep-orange-8'" @click="acct.net = acct.net === 'ok' ? 'offline' : 'ok'" />
  </div>
</template>
