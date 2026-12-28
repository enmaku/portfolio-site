<script setup>
// #697: the sign-in form: Google first, then email. Four faces: sign in, create, reset, reset sent.
// What it says must not give away whether an address has an account: the texts are in account-owner/signInMessages.js.
import { ref, computed, watch } from 'vue'
import { PRIVACY_PATH } from '../../../account-owner/privacyPath.js'
import { signInGoogle, signInEmail, signUp, sendReset } from './account.js'
const emit = defineEmits(['face']) // the dialog titles itself from the face (#1004)
const mode = ref('in'); const email = ref(''); const pw = ref(''); const show = ref(false); const err = ref(''); const busy = ref('')
watch(mode, (m) => { err.value = ''; emit('face', m) }, { immediate: true })
const ok = computed(() => /.+@.+/.test(email.value) && (mode.value === 'reset' || pw.value.length > (mode.value === 'up' ? 7 : 0)))
async function run(k, fn) { err.value = ''; busy.value = k; try { err.value = await fn() } finally { busy.value = '' } }
const google = () => run('google', signInGoogle)
async function submit() {
  if (!ok.value || busy.value) return
  if (mode.value === 'in') run('email', () => signInEmail(email.value, pw.value))
  else if (mode.value === 'up') run('email', () => signUp(email.value, pw.value))
  else { await run('email', () => sendReset(email.value)); if (!err.value) mode.value = 'sent' }
}
</script>
<template>
  <div v-if="mode === 'sent'" class="column q-gutter-y-md">
    <div class="text-subtitle1">Check your email</div>
    <div>If {{ email }} has an account, a link to set a new password is on its way.</div>
    <q-btn outline no-caps label="Back to sign in" @click="mode = 'in'" />
  </div>
  <q-form v-else class="column q-gutter-y-md" @submit="submit">
    <template v-if="mode !== 'reset'">
      <q-btn outline no-caps icon="img:https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" label="Continue with Google" :loading="busy === 'google'" :disable="!!busy" @click="google" />
      <div class="row items-center no-wrap text-grey-5 text-caption"><q-separator class="col" /><span class="q-px-sm">or</span><q-separator class="col" /></div>
    </template>
    <q-banner v-if="err" role="alert" dense rounded class="bg-negative text-white">{{ err }}</q-banner>
    <q-input v-model="email" dense outlined type="email" label="Email" autocomplete="email" />
    <q-input v-if="mode !== 'reset'" v-model="pw" dense outlined :type="show ? 'text' : 'password'" label="Password" :hint="mode === 'up' ? 'At least 8 characters' : undefined" :autocomplete="mode === 'up' ? 'new-password' : 'current-password'">
      <template #append><q-btn flat round dense size="sm" :icon="show ? 'visibility_off' : 'visibility'" :aria-label="show ? 'Hide password' : 'Show password'" @click="show = !show" /></template>
    </q-input>
    <q-btn type="submit" unelevated no-caps color="primary" :label="{ in: 'Sign in', up: 'Create account', reset: 'Send link' }[mode]" :loading="busy === 'email'" :disable="!ok || !!busy" />
    <div class="row items-center justify-between">
      <q-btn v-if="mode === 'in'" flat dense no-caps label="Create account" @click="mode = 'up'" /><q-btn v-else flat dense no-caps label="Back to sign in" @click="mode = 'in'" />
      <q-btn v-if="mode === 'in'" flat dense no-caps color="grey-5" label="Forgot password?" @click="mode = 'reset'" />
    </div>
    <div class="text-caption text-grey-5">One account for CritCrafter, Time Tracker and Game Manager. <router-link class="text-light-blue-3" :to="PRIVACY_PATH" target="_blank">Privacy</router-link></div>
  </q-form>
</template>
