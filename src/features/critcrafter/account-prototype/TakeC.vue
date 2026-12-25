<script setup>
// PROTOTYPE (#697) take C: a full page behind its own tab. Signed out it is the sign-in page; signed in, cards for each part.
import { acct, askSignOut } from './account.js'
import AuthForm from './AuthForm.vue'
import AcctIdentity from './AcctIdentity.vue'
import MoveList from './MoveList.vue'
import OptionsList from './OptionsList.vue'
import DangerZone from './DangerZone.vue'
</script>
<template>
  <div v-if="acct.open" class="absolute-full scroll ac-page">
    <div v-if="!acct.user" class="row justify-center q-col-gutter-xl q-pa-xl" style="max-width:1000px;margin:0 auto">
      <div class="col-6"><div class="text-h5 q-mb-md">{{ acct.why || 'Sign in to CritCrafter' }}</div>
        <q-list>
          <q-item class="q-px-none"><q-item-section avatar><q-icon name="cloud_done" /></q-item-section><q-item-section>Open your characters on any device</q-item-section></q-item>
          <q-item class="q-px-none"><q-item-section avatar><q-icon name="link" /></q-item-section><q-item-section>Share a viewer link</q-item-section></q-item>
          <q-item class="q-px-none"><q-item-section avatar><q-icon name="computer" /></q-item-section><q-item-section>Without an account, characters save in this browser</q-item-section></q-item>
        </q-list></div>
      <div class="col-6"><q-card flat bordered class="cc-card q-pa-lg"><AuthForm /></q-card></div>
    </div>
    <div v-else class="q-pa-lg ac-grid">
      <q-card flat bordered class="cc-card q-pa-md"><div class="cc-label q-mb-sm">Signed in</div><AcctIdentity /><q-btn outline no-caps icon="logout" label="Sign out" class="q-mt-md" @click="askSignOut" /></q-card>
      <q-card flat bordered class="cc-card q-pa-md ac-tall"><div class="cc-label q-mb-sm">Characters</div>
        <MoveList height="420px" /></q-card>
      <q-card flat bordered class="cc-card q-pa-md"><OptionsList /></q-card>
      <q-card flat bordered class="cc-card q-pa-md"><div class="cc-label q-mb-sm">Delete</div><DangerZone /></q-card>
    </div>
  </div>
</template>
<style scoped>
.ac-page { background: var(--q-dark-page, #121212); z-index: 2100 }
.ac-grid { display:grid; grid-template-columns:1fr 1fr; gap:16px; max-width:1100px; margin:0 auto; align-items:start }
.ac-tall { grid-row: span 3 }
.ac-grid { grid-template-rows:auto auto 1fr }
</style>
