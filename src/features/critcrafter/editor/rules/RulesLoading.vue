<script setup>
// Stands where the sheet will be until the rules are here: a bar while they download, a spinner while they come from this
// browser, and Retry when the download failed.
import { rules, progressText } from './rules.js'
const reload = () => location.reload()
</script>
<template>
  <div class="absolute-full column items-center justify-center text-center q-pa-lg">
    <div v-if="rules.state.failed" class="column items-center" role="alert">
      <q-icon :name="rules.state.failed === 'newer-schema' ? 'update' : 'cloud_off'" size="56px" color="grey-6" />
      <template v-if="rules.state.failed === 'newer-schema'">
        <div class="text-h5 q-mt-md">Reload to get the new version</div>
        <div class="text-grey-5 q-mt-sm" style="max-width:420px">The rules are for a newer version of CritCrafter than the one open in this tab.</div>
        <q-btn class="q-mt-md" unelevated no-caps color="primary" label="Reload" @click="reload" />
      </template>
      <template v-else>
        <div class="text-h5 q-mt-md">Couldn't download the rules</div>
        <div class="text-grey-5 q-mt-sm" style="max-width:420px">Check your connection, then try again.</div>
        <q-btn class="q-mt-md" unelevated no-caps color="primary" label="Retry" @click="rules.start()" />
      </template>
    </div>
    <template v-else-if="rules.state.progress">
      <div class="q-mb-sm">{{ progressText(rules.state.progress) }}</div>
      <q-linear-progress :value="rules.state.progress.done / rules.state.progress.total" size="10px" rounded instant-feedback color="primary" track-color="grey-9" style="width:320px" aria-label="Downloading rules" />
    </template>
    <template v-else><q-spinner size="40px" color="primary" /><div class="text-grey-5 q-mt-sm" role="status">Loading rules</div></template>
  </div>
</template>
