<script setup>
// PROTOTYPE (#698) take C: a panel that opens across the library, under the action row: Pathbuilder on the left, any file on the right.
import { imp, closeStart, readFile } from './imp.js'
import { pickFile } from '../library-prototype/library.js'
import ImpStart from './ImpStart.vue'
</script>
<template>
  <q-slide-transition><div v-if="imp.start" class="q-px-lg q-pb-md" style="max-width:1200px"><div class="cc-card q-pa-md relative-position"><div class="row no-wrap q-col-gutter-lg">
    <div class="col"><div class="text-subtitle1 q-mb-sm">From Pathbuilder</div><ImpStart recent no-file /></div>
    <div class="col"><div class="text-subtitle1 q-mb-sm">From a file</div>
      <div class="im-drop column items-center justify-center cursor-pointer" @click="pickFile(readFile)"><q-icon name="file_upload" size="32px" /><div>Drop a file here, or click to choose</div><div class="text-caption text-grey-5">CritCrafter, Pathbuilder or a backup</div></div></div></div>
    <q-btn flat round dense icon="close" aria-label="Close" class="absolute-top-right q-ma-sm" @click="closeStart" />
  </div></div></q-slide-transition>
</template>
<style scoped>.im-drop { border:2px dashed rgba(255,255,255,.3); border-radius:8px; min-height:120px } .im-drop:hover { border-color:#fff }</style>
