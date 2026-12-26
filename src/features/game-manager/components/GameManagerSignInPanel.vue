<template>
  <q-card flat bordered class="gm-sign-in-panel">
    <q-card-section v-if="loading" class="column items-center q-py-xl" data-testid="gm-auth-loading">
      <q-circular-progress indeterminate size="32px" color="primary" />
    </q-card-section>

    <q-card-section v-else-if="!isConfigured" data-testid="gm-auth-unconfigured">
      <q-banner rounded class="bg-grey-9 text-grey-4">
        Game Manager sign-in is unavailable until Firebase is configured in this environment.
      </q-banner>
    </q-card-section>

    <template v-else-if="isAccountOwner">
      <q-card-section data-testid="gm-auth-signed-in">
        <div class="text-h6 text-weight-medium q-mb-xs">Signed in</div>
        <div class="text-body2 text-grey-5 q-mb-md">{{ user?.email ?? user?.displayName ?? 'Account owner' }}</div>
        <q-btn
          outline
          no-caps
          color="grey-6"
          class="full-width"
          label="Sign out"
          data-testid="gm-auth-sign-out-btn"
          :loading="actionPending"
          @click="signOutConfirmOpen = true"
        />
      </q-card-section>

      <q-dialog v-model="signOutConfirmOpen" persistent>
        <q-card class="gm-dialog-card gm-dialog-card--narrow">
          <q-card-section class="text-h6">Sign out?</q-card-section>
          <q-card-section class="q-pt-none text-body2">
            Sign out of Game Manager on this device?
          </q-card-section>
          <q-card-actions align="right">
            <q-btn flat label="Cancel" color="grey" data-testid="gm-auth-sign-out-cancel" @click="cancelSignOut" />
            <q-btn
              unelevated
              label="Sign out"
              color="primary"
              data-testid="gm-auth-sign-out-confirm"
              :loading="actionPending"
              @click="confirmSignOut"
            />
          </q-card-actions>
        </q-card>
      </q-dialog>
    </template>

    <template v-else>
      <q-card-section data-testid="gm-auth-sign-in-form">
        <div class="column items-center q-mb-md">
          <MeepleIcon size="48px" />
        </div>
        <div class="text-h6 text-weight-medium q-mb-xs">Sign in</div>
        <div class="text-body2 text-grey-5 q-mb-lg">
          Use Google or email to access your Game Manager collection and play history.
        </div>

        <q-banner v-if="errorMessage" rounded class="bg-negative text-white q-mb-md" data-testid="gm-auth-error">
          {{ errorMessage }}
        </q-banner>

        <div class="column q-gutter-y-md">
          <q-btn
            outline
            no-caps
            color="grey-5"
            class="full-width gm-sign-in-panel__google-btn"
            icon="img:https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg"
            label="Continue with Google"
            data-testid="gm-auth-google-btn"
            :loading="actionPending"
            @click="onGoogleSignIn"
          />

          <q-separator class="q-my-xs" />

          <form class="column q-gutter-y-md" @submit.prevent="onEmailSignIn">
            <q-input
              v-model="email"
              type="email"
              label="Email"
              outlined
              dense
              autocomplete="email"
              data-testid="gm-auth-email-input"
              :disable="actionPending"
            />
            <q-input
              v-model="password"
              type="password"
              label="Password"
              outlined
              dense
              autocomplete="current-password"
              data-testid="gm-auth-password-input"
              :disable="actionPending"
            />

            <q-btn
              type="submit"
              unelevated
              no-caps
              color="primary"
              class="full-width"
              label="Sign in with email"
              data-testid="gm-auth-sign-in-btn"
              :loading="actionPending"
              :disable="!canSubmitEmail"
            />
            <q-btn
              type="button"
              flat
              no-caps
              color="grey-5"
              class="full-width"
              label="Create account"
              data-testid="gm-auth-create-account-btn"
              :loading="actionPending"
              :disable="!canSubmitEmail"
              @click="onCreateAccount"
            />
          </form>
        </div>
        <div class="text-caption text-center q-mt-md"><router-link class="text-light-blue-3" :to="PRIVACY_PATH" target="_blank">Privacy</router-link></div>
      </q-card-section>
    </template>
  </q-card>
</template>

<script setup>
import { computed, ref } from 'vue'
import MeepleIcon from '../../../components/MeepleIcon.vue'
import { useGameManagerAuth } from '../composables/useGameManagerAuth.js'
import { PRIVACY_PATH } from '../../account-owner/privacyPath.js'
import { useGameManagerBackLayerRef } from '../composables/useGameManagerBrowserBack.js'

const {
  user,
  isAccountOwner,
  loading,
  isConfigured,
  signInWithGoogle,
  createAccountWithEmailPassword,
  signInWithEmailPassword,
  signOut,
} = useGameManagerAuth()

const email = ref('')
const password = ref('')
const actionPending = ref(false)
const errorMessage = ref('')
const signOutConfirmOpen = ref(false)

useGameManagerBackLayerRef(signOutConfirmOpen, 'gm-auth-sign-out')

const canSubmitEmail = computed(() => email.value.trim().length > 0 && password.value.length > 0)

/**
 * @param {() => Promise<unknown>} action
 */
async function runAuthAction(action) {
  errorMessage.value = ''
  actionPending.value = true
  try {
    await action()
  } catch (err) {
    errorMessage.value = err instanceof Error ? err.message : 'Sign-in failed.'
  } finally {
    actionPending.value = false
  }
}

function onGoogleSignIn() {
  return runAuthAction(() => signInWithGoogle())
}

function onEmailSignIn() {
  if (!canSubmitEmail.value) return
  return runAuthAction(() => signInWithEmailPassword(email.value.trim(), password.value))
}

function onCreateAccount() {
  if (!canSubmitEmail.value) return
  return runAuthAction(() => createAccountWithEmailPassword(email.value.trim(), password.value))
}

function cancelSignOut() {
  signOutConfirmOpen.value = false
}

async function confirmSignOut() {
  await runAuthAction(() => signOut())
  signOutConfirmOpen.value = false
}
</script>

<style scoped>
.gm-sign-in-panel {
  background: rgba(255, 255, 255, 0.03);
  border-color: rgba(255, 255, 255, 0.08);
  max-width: 28rem;
}

.gm-sign-in-panel__google-btn :deep(.q-icon) {
  width: 1.125rem;
  height: 1.125rem;
}
</style>
