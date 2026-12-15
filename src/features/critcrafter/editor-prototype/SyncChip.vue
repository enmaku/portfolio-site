<script setup>
import { useQuasar } from 'quasar'
const $q = useQuasar()
</script>
<template>
  <div class="row items-center q-gutter-xs no-wrap">
    <q-chip dense outline color="positive" icon="cloud_done" label="Saved · synced" />
    <q-chip dense outline label="link key 7f3a…c91" class="gt-md" />
    <q-btn dense outline no-caps icon="link" label="Copy viewer link" @click="$q.notify({ message: 'Viewer link copied (prototype)', timeout: 1200 })" />
  </div>
</template>
