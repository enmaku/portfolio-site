<script setup>
// PROTOTYPE (#697). The sign-in form, the same in every take: Google first, then email. Four faces: sign in, create, reset, reset sent.
// Toy errors: password "wrong" fails; creating an account with an address starting "taken" is refused.
import { ref, computed, watch } from 'vue'
import { acct, signInAs } from './account.js'
const mode = ref('in'); const email = ref(''); const pw = ref(''); const show = ref(false); const err = ref(''); const busy = ref('')
watch(mode, () => { err.value = '' })
const ok = computed(() => /.+@.+/.test(email.value) && (mode.value === 'reset' || pw.value.length > (mode.value === 'up' ? 7 : 0)))
function run(k, fn) { err.value = ''; busy.value = k; setTimeout(() => { busy.value = ''; if (acct.net !== 'ok') err.value = "Couldn't reach the sign-in service. Check your connection and try again."; else fn() }, 600) }
const google = () => run('google', () => signInAs('google'))
function submit() {
  if (!ok.value) return
  run('email', () => {
    if (mode.value === 'reset') { mode.value = 'sent'; return }
    if (mode.value === 'up') { if (email.value.startsWith('taken')) { err.value = 'This email already has an account. Sign in instead, or continue with Google if you used that.'; return } signInAs('unverified', email.value); return }
    if (pw.value === 'wrong') { err.value = "That email and password don't match. If you signed up with Google, continue with Google."; return }
    signInAs('email', email.value)
  })
}
</script>
<template>
  <div v-if="mode === 'sent'" class="column q-gutter-y-md">
    <div class="text-subtitle1">Check your email</div>
    <div>If {{ email }} has an account, a link to set a new password is on its way.</div>
    <q-btn outline no-caps label="Back to sign in" @click="mode = 'in'" />
  </div>
  <q-form v-else data-protonpass-ignore="true" class="column q-gutter-y-md" @submit="submit">
    <template v-if="mode !== 'reset'">
      <q-btn outline no-caps icon="img:https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" label="Continue with Google" :loading="busy === 'google'" :disable="!!busy" @click="google" />
      <div class="row items-center no-wrap text-grey-5 text-caption"><q-separator class="col" /><span class="q-px-sm">or</span><q-separator class="col" /></div>
    </template>
    <div v-else>Enter your email to get a link for setting a new password.</div>
    <q-banner v-if="err" dense rounded class="bg-negative text-white">{{ err }}</q-banner>
    <q-input v-model="email" data-protonpass-ignore="true" data-1p-ignore data-lpignore="true" dense outlined type="email" label="Email" autocomplete="email" />
    <q-input v-if="mode !== 'reset'" v-model="pw" data-protonpass-ignore="true" data-1p-ignore data-lpignore="true" dense outlined :type="show ? 'text' : 'password'" label="Password" :hint="mode === 'up' ? 'At least 8 characters' : undefined" :autocomplete="mode === 'up' ? 'new-password' : 'current-password'">
      <template #append><q-btn flat round dense size="sm" :icon="show ? 'visibility_off' : 'visibility'" :aria-label="show ? 'Hide password' : 'Show password'" @click="show = !show" /></template>
    </q-input>
    <q-btn type="submit" unelevated no-caps color="primary" :label="{ in: 'Sign in', up: 'Create account', reset: 'Send link' }[mode]" :loading="busy === 'email'" :disable="!ok || !!busy" />
    <div class="row items-center justify-between">
      <q-btn v-if="mode === 'in'" flat dense no-caps label="Create account" @click="mode = 'up'" /><q-btn v-else flat dense no-caps label="Back to sign in" @click="mode = 'in'" />
      <q-btn v-if="mode === 'in'" flat dense no-caps color="grey-5" label="Forgot password?" @click="mode = 'reset'" />
    </div>
    <div class="text-caption text-grey-5">One account for CritCrafter, Time Tracker and Game Manager.</div>
  </q-form>
</template>
