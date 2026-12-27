<script setup>
// #697: confirm your email, sign out with unsaved changes, move to cloud, the two deletions.
import { computed, ref, watch } from 'vue'
import { acct, askLink, verified, signOut, saveAllAndSignOut, unsavedCloud, canSaveAll, deleteCloudChars, confirmIdentity, deleteAccount, cloudChars, browserChars } from './account.js'
import { lib, nav, entryOf } from '../library/library.js'
import { charName } from '../plan/details.js'
import MoveList from './MoveList.vue'
const kind = computed(() => acct.dlg?.kind)
const close = () => { acct.dlg = null; acct.then = null }
const pw = ref(''); const reauthed = ref(false); const err = ref(''); const busy = ref('')
watch(kind, () => { pw.value = ''; reauthed.value = false; err.value = '' })
const google = computed(() => acct.user?.provider === 'google')
const count = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`
// The unsaved cloud characters: the one on screen, and those in other tabs.
const out = computed(() => (kind.value === 'signout' ? unsavedCloud() : []))
const outWhat = computed(() => (out.value.length > 1 ? `${out.value.length} characters` : `“${out.value[0] === lib.openId ? charName() : entryOf(out.value[0])?.name}”`))
const savable = computed(() => kind.value === 'signout' && canSaveAll())
async function delChars() { const n = await deleteCloudChars(); if (n) nav.notify(`Deleted ${n} cloud character${n === 1 ? '' : 's'}`) }
async function withGoogle() {
  busy.value = 'google'; err.value = ''
  const { ok, error } = await confirmIdentity()
  reauthed.value = ok; err.value = error; busy.value = ''
}
async function delAccount() {
  if (busy.value || !(google.value ? reauthed.value : pw.value)) return
  busy.value = 'delete'; err.value = ''
  if (!google.value) {
    const { ok, error } = await confirmIdentity(pw.value)
    if (!ok) { err.value = error; busy.value = ''; return }
  }
  err.value = await deleteAccount()
  if (err.value) reauthed.value = false
  busy.value = ''
}
</script>
<template>
  <q-dialog aria-label="Confirm your email" :model-value="kind === 'verify'" @update:model-value="close"><q-card v-if="acct.user" class="tt-dialog-card" style="width:440px">
    <q-card-section class="row items-center"><div class="text-h6">Confirm your email</div><q-space /><q-btn flat round dense icon="close" aria-label="Close" @click="close" /></q-card-section>
    <q-card-section class="q-pt-none">{{ acct.linkSent ? `We sent a link to ${acct.user.email}. Open it to start saving to the cloud.` : `Confirm ${acct.user.email} to start saving to the cloud.` }} Until then, characters save in this browser.</q-card-section>
    <q-card-actions align="right"><q-btn flat no-caps :label="acct.linkSent ? 'Send again' : 'Send a link'" @click="askLink" /><q-btn unelevated no-caps color="primary" label="I've confirmed" @click="verified" /></q-card-actions></q-card></q-dialog>

  <q-dialog aria-label="Sign out" :model-value="kind === 'signout'" @update:model-value="close"><q-card class="tt-dialog-card" style="width:460px">
    <q-card-section class="text-h6">{{ savable ? `Save ${outWhat} before signing out?` : `Discard the unsaved changes to ${outWhat}?` }}</q-card-section>
    <q-card-section class="q-pt-none">{{ !savable ? 'An unfinished import can\'t be saved yet. Signing out closes it and the import is lost.' : out.length > 1 ? 'They have changes that aren\'t in the cloud. Signing out closes them, and if you don\'t save, they are lost.' : 'It has changes that aren\'t in the cloud. Signing out closes it, and if you don\'t save, they are lost.' }}</q-card-section>
    <q-card-actions align="right"><q-btn flat no-caps label="Cancel" @click="close" /><q-btn flat no-caps color="negative" :label="savable ? 'Don\'t save' : 'Discard and sign out'" @click="signOut" /><q-btn v-if="savable" unelevated no-caps color="primary" label="Save and sign out" :loading="lib.saving" @click="saveAllAndSignOut" /></q-card-actions></q-card></q-dialog>

  <q-dialog aria-label="Move to the cloud" :model-value="kind === 'move'" @update:model-value="close"><q-card class="tt-dialog-card" style="width:480px">
    <q-card-section class="row items-center"><div class="text-h6">Move to the cloud</div><q-space /><q-btn flat round dense icon="close" aria-label="Close" @click="close" /></q-card-section>
    <q-card-section class="q-pt-none"><MoveList /></q-card-section></q-card></q-dialog>

  <q-dialog aria-label="Delete cloud characters" :model-value="kind === 'delChars'" @update:model-value="close"><q-card class="tt-dialog-card" style="width:460px">
    <q-card-section class="text-h6">Delete {{ count(cloudChars.length, 'cloud character') }}?</q-card-section>
    <q-card-section class="q-pt-none">They are deleted for good, on every device, and their viewer links stop working. {{ browserChars.length }} saved in this browser stay, and so does your account.</q-card-section>
    <q-card-actions align="right"><q-btn flat no-caps label="Cancel" @click="close" /><q-btn unelevated no-caps color="negative" icon="delete" label="Delete characters" @click="delChars" /></q-card-actions></q-card></q-dialog>

  <q-dialog aria-label="Delete account" :model-value="kind === 'delAccount'" :persistent="busy === 'delete'" @update:model-value="close"><q-card v-if="acct.user" class="tt-dialog-card" style="width:480px">
    <q-card-section class="text-h6">Delete your account?</q-card-section>
    <q-card-section class="q-pt-none">This account is shared by every project on this site. Deleting it deletes, for good:
      <ul class="q-my-sm"><li>{{ count(cloudChars.length, 'CritCrafter cloud character') }} and their viewer links</li><li>Everything in Time Tracker, including shared invoices</li><li>Everything in Game Manager</li></ul>
      Characters saved in this browser stay.
      <q-banner v-if="err" role="alert" dense rounded class="bg-negative text-white q-mt-md">{{ err }}</q-banner>
      <div class="q-mt-md"><q-btn v-if="google" outline no-caps :disable="reauthed || !!busy" :loading="busy === 'google'" :icon="reauthed ? 'check' : 'img:https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg'" :label="reauthed ? 'Confirmed with Google' : 'Confirm with Google'" @click="withGoogle" /><q-input v-else v-model="pw" data-protonpass-ignore="true" data-1p-ignore data-lpignore="true" dense outlined type="password" label="Your password" autocomplete="current-password" :disable="!!busy" @keyup.enter="delAccount" /></div>
    </q-card-section>
    <q-card-actions align="right"><q-btn flat no-caps label="Cancel" :disable="busy === 'delete'" @click="close" /><q-btn unelevated no-caps color="negative" icon="delete" label="Delete account" :loading="busy === 'delete'" :disable="(google ? !reauthed : !pw) || !!busy" @click="delAccount" /></q-card-actions></q-card></q-dialog>
</template>
