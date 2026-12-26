<script setup>
// #697: small dialogs over whatever you were doing. Sign in, and Account (identity and the deletions).
import { acct, closeSurface, askSignOut } from './account.js'
import { PRIVACY_PATH } from '../../../account-owner/privacyPath.js'
import AuthForm from './AuthForm.vue'
import AcctIdentity from './AcctIdentity.vue'
import DangerZone from './DangerZone.vue'
</script>
<template>
  <q-dialog aria-label="Sign in" :model-value="acct.open" @update:model-value="closeSurface">
    <q-card class="tt-dialog-card" style="width:400px">
      <q-card-section class="row items-center q-pb-sm"><div class="text-h6">Sign in</div><q-space /><q-btn flat round dense icon="close" aria-label="Close" @click="closeSurface" /></q-card-section>
      <q-card-section class="q-pt-none"><div class="text-grey-5 q-mb-md">{{ acct.why || 'Keep characters in the cloud and open them on any device.' }}</div><AuthForm /></q-card-section>
    </q-card>
  </q-dialog>
  <q-dialog aria-label="Account" v-model="acct.settings">
    <q-card v-if="acct.user" class="tt-dialog-card" style="width:460px">
      <q-card-section class="row items-center q-pb-sm"><div class="text-h6">Account</div><q-space /><q-btn flat round dense icon="close" aria-label="Close" @click="acct.settings = false" /></q-card-section>
      <q-card-section class="q-pt-none"><AcctIdentity /><q-btn outline no-caps icon="logout" label="Sign out" class="q-mt-md" @click="askSignOut" /></q-card-section>
      <q-separator /><q-card-section><DangerZone /><div class="text-caption q-mt-md"><router-link class="text-light-blue-3" :to="PRIVACY_PATH" target="_blank">Privacy</router-link></div></q-card-section>
    </q-card>
  </q-dialog>
</template>
