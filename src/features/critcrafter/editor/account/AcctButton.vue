<script setup>
// #697: the far right of the tab strip, on every tab: an avatar with a menu, or Sign in.
import { acct, initial, askSignIn, askSignOut, browserChars, cloudChars, CAP } from './account.js'
import { PRIVACY_PATH } from '../../../account-owner/privacyPath.js'
import AcctIdentity from './AcctIdentity.vue'
import { vRoving } from '../a11y/roving.js'
</script>
<template>
  <q-space />
  <q-btn v-if="acct.ready && !acct.user" flat dense no-caps no-wrap icon="login" label="Sign in" class="q-mb-xs q-px-sm" @click="askSignIn()" />
  <q-btn v-else-if="acct.user" flat round dense class="q-mb-xs" aria-label="Account">
    <q-avatar size="26px" color="primary" text-color="white">{{ initial }}</q-avatar><q-badge v-if="!acct.user.verified" floating rounded color="warning" />
    <q-tooltip>{{ acct.user.email }}</q-tooltip>
    <q-menu anchor="bottom right" self="top right"><div style="width:320px">
      <div class="q-pa-md"><AcctIdentity /></div><q-separator />
      <q-list v-roving role="none">
        <q-item v-close-popup role="menuitem" clickable :disable="!browserChars.length" @click="acct.dlg = { kind: 'move' }"><q-item-section avatar><q-icon name="cloud_upload" /></q-item-section><q-item-section>Move characters to the cloud…<q-item-label caption>{{ browserChars.length }} in this browser, {{ cloudChars.length }} of {{ CAP }} in the cloud</q-item-label></q-item-section></q-item>
        <q-item v-close-popup role="menuitem" clickable @click="acct.settings = true"><q-item-section avatar><q-icon name="manage_accounts" /></q-item-section><q-item-section>Account…</q-item-section></q-item>
        <q-item v-close-popup role="menuitem" clickable @click="askSignOut"><q-item-section avatar><q-icon name="logout" /></q-item-section><q-item-section>Sign out</q-item-section></q-item>
        <q-item v-close-popup role="menuitem" clickable :to="PRIVACY_PATH" target="_blank"><q-item-section avatar><q-icon name="privacy_tip" /></q-item-section><q-item-section>Privacy</q-item-section></q-item>
      </q-list></div>
    </q-menu>
  </q-btn>
</template>
