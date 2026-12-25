<script setup>
// PROTOTYPE (#697). The far right of the tab strip, on every tab. A: avatar with a menu. B: avatar that opens the panel. C: an Account tab.
import { acct, initial, askSignIn, askSignOut, browserChars, cloudChars, CAP } from './account.js'
import AcctIdentity from './AcctIdentity.vue'
</script>
<template>
  <q-space />
  <div v-if="acct.take === 'C'" class="ac-tab row items-center no-wrap" :class="{ 'ac-tab--on': acct.open }" @click="acct.open = true">
    <q-icon :name="acct.user ? 'account_circle' : 'login'" size="18px" class="q-mr-xs" />{{ acct.user ? 'Account' : 'Sign in' }}<q-icon v-if="acct.user && !acct.user.verified" name="error" color="warning" class="q-ml-xs" />
  </div>
  <q-btn v-else-if="!acct.user" flat dense no-caps no-wrap icon="login" label="Sign in" class="q-mb-xs q-px-sm" @click="askSignIn()" />
  <q-btn v-else flat round dense class="q-mb-xs" aria-label="Account" @click="acct.take === 'B' && (acct.open = true)">
    <q-avatar size="26px" color="primary" text-color="white">{{ initial }}</q-avatar><q-badge v-if="!acct.user.verified" floating rounded color="warning" />
    <q-tooltip>{{ acct.user.email }}</q-tooltip>
    <q-menu v-if="acct.take === 'A'" anchor="bottom right" self="top right"><div style="width:320px">
      <div class="q-pa-md"><AcctIdentity /></div><q-separator />
      <q-list>
        <q-item v-close-popup clickable :disable="!browserChars.length" @click="acct.dlg = { kind: 'move' }"><q-item-section avatar><q-icon name="cloud_upload" /></q-item-section><q-item-section>Move characters to the cloud…<q-item-label caption>{{ browserChars.length }} in this browser, {{ cloudChars.length }} of {{ CAP }} in the cloud</q-item-label></q-item-section></q-item>
        <q-item v-close-popup clickable @click="acct.settings = true"><q-item-section avatar><q-icon name="manage_accounts" /></q-item-section><q-item-section>Account…</q-item-section></q-item>
        <q-item v-close-popup clickable @click="askSignOut"><q-item-section avatar><q-icon name="logout" /></q-item-section><q-item-section>Sign out</q-item-section></q-item>
      </q-list></div>
    </q-menu>
  </q-btn>
</template>
<style scoped>
.ac-tab { padding:6px 12px; border-radius:8px 8px 0 0; background:#1d1d1d; color:#bbb; cursor:pointer; font-size:13px; white-space:nowrap }
.ac-tab:hover { color:#fff }
.ac-tab--on { background:#2a2a2a; color:#fff; box-shadow:inset 0 2px 0 var(--q-primary) }
</style>
