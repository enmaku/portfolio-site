<script setup>
// PROTOTYPE (#697) take B: one panel on the right, the same shape as Settings, holding everything to do with you: sign-in, moving
// characters, editor options and the deletions. The sheet stays in view beside it.
import { acct, closeSurface, askSignOut } from './account.js'
import AuthForm from './AuthForm.vue'
import AcctIdentity from './AcctIdentity.vue'
import MoveList from './MoveList.vue'
import OptionsList from './OptionsList.vue'
import DangerZone from './DangerZone.vue'
</script>
<template>
  <q-dialog :model-value="acct.open" position="right" full-height @update:model-value="closeSurface">
    <q-card dark class="column no-wrap" style="width:440px;max-width:92vw;height:100%">
      <q-card-section class="row items-center no-wrap q-pb-sm"><q-icon name="account_circle" size="22px" class="q-mr-sm" /><div class="text-h6 col">{{ acct.user ? 'Account' : 'Sign in' }}</div><q-btn flat round dense icon="close" aria-label="Close" @click="closeSurface" /></q-card-section>
      <q-separator dark />
      <q-scroll-area class="col">
        <q-card-section v-if="!acct.user"><div class="text-grey-5 q-mb-md">{{ acct.why || 'Keep characters in the cloud and open them on any device.' }}</div><AuthForm /></q-card-section>
        <template v-else>
          <q-card-section><AcctIdentity /><q-btn outline no-caps icon="logout" label="Sign out" class="q-mt-md" @click="askSignOut" /></q-card-section>
          <q-separator dark />
          <q-card-section><div class="cc-label q-mb-sm">Move to the cloud</div><MoveList height="240px" /></q-card-section>
        </template>
        <q-separator dark /><q-card-section><OptionsList /></q-card-section>
        <template v-if="acct.user"><q-separator dark /><q-card-section><DangerZone /></q-card-section></template>
      </q-scroll-area>
    </q-card>
  </q-dialog>
</template>
