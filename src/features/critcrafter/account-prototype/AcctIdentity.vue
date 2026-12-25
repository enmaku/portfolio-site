<script setup>
// PROTOTYPE (#697). Who is signed in, and the confirm-your-email notice.
import { acct, initial, verified } from './account.js'
import { nav } from '../library-prototype/library.js'
</script>
<template>
  <div class="row items-center no-wrap">
    <q-avatar size="40px" color="primary" text-color="white" class="q-mr-md">{{ initial }}</q-avatar>
    <div class="col" style="min-width:0"><div class="ellipsis text-weight-medium">{{ acct.user.name || acct.user.email }}</div><div class="ellipsis text-caption text-grey-5">{{ acct.user.name ? acct.user.email : '' }}{{ acct.user.name ? ' · ' : '' }}{{ acct.user.provider === 'google' ? 'Google' : 'Email and password' }}</div></div>
  </div>
  <q-banner v-if="!acct.user.verified" dense rounded class="bg-warning text-black q-mt-sm">Confirm your email to use the cloud. We sent a link to {{ acct.user.email }}.
    <template #action><q-btn flat dense no-caps label="Send again" @click="nav.notify('Sent again')" /><q-btn flat dense no-caps label="I've confirmed" @click="verified" /></template>
  </q-banner>
</template>
