<script setup>
// PROTOTYPE (#697). The two deletions from #694: CritCrafter's cloud characters, and the whole site account.
import { acct, cloudChars } from './account.js'
</script>
<template>
  <div class="column items-start q-gutter-y-sm">
    <q-btn outline no-caps color="negative" icon="delete" :label="`Delete my cloud characters (${cloudChars.length})`" :disable="!cloudChars.length" @click="acct.dlg = { kind: 'delChars' }" />
    <q-btn outline no-caps color="negative" icon="delete" label="Delete my account" @click="acct.dlg = { kind: 'delAccount' }" />
  </div>
</template>
