<script setup>
// PROTOTYPE (#698). The Pathbuilder form, shared by every take's start surface: an id or link, or its JSON file.
import { imp, submitId, readFile, RECENT } from './imp.js'
import { pickFile } from '../library-prototype/library.js'
defineProps({ recent: Boolean, noFile: Boolean })
</script>
<template>
  <q-form @submit="submitId()">
    <div class="row no-wrap items-start q-gutter-sm">
      <q-input v-model="imp.text" dense outlined autofocus class="col" label="Pathbuilder id or link" :error="!!imp.err" :error-message="imp.err" :disable="imp.busy" @update:model-value="imp.err = ''" />
      <q-btn type="submit" unelevated no-caps color="primary" label="Import" style="height:40px" :loading="imp.busy" :disable="!imp.text.trim()" />
    </div>
    <div v-if="recent" class="q-mb-md"><div class="cc-label q-mb-xs">Recent in the viewer</div>
      <q-chip v-for="r in RECENT" :key="r.id" clickable dense outline class="q-ml-none" :label="r.name" @click="submitId(r.id)" /></div>
    <q-btn v-if="!noFile" flat dense no-caps icon="file_upload" label="Or choose its JSON file" @click="pickFile(readFile)" />
  </q-form>
</template>
