<script setup>
// #698: the Pathbuilder form in the Import button's popover: an id or link, or its JSON file.
import { imp, submitId, readFile } from './imp.js'
import { loadRecent } from '../../viewer/recent.js'
import { pickFile } from '../library/library.js'
import ChipBtn from '../a11y/ChipBtn.vue'
const recent = loadRecent() // the popover is made afresh each time it opens
</script>
<template>
  <q-form @submit="submitId()">
    <div class="row no-wrap items-start q-gutter-sm">
      <q-input v-model="imp.text" dense outlined autofocus class="col" label="Pathbuilder id or link" :error="!!imp.err" :error-message="imp.err" :disable="imp.busy" @update:model-value="imp.err = ''" />
      <q-btn type="submit" unelevated no-caps color="primary" label="Import" style="height:40px" :loading="imp.busy" :disable="!imp.text.trim()" />
    </div>
    <div v-if="recent.length" class="q-mb-md"><div class="cc-label q-mb-xs">Recent in the viewer</div>
      <ChipBtn v-for="r in recent" :key="r.id" dense outline class="q-ml-none" :label="r.name" @click="submitId(r.id)" /></div>
    <q-btn flat dense no-caps icon="file_upload" label="Or choose its JSON file" @click="pickFile(readFile)" />
  </q-form>
</template>
