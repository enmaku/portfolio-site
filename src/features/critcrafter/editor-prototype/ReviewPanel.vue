<script setup>
// #698: the way back to the import report, for a character that came from Pathbuilder.
import { imp, rep, left } from '../import-prototype/imp.js'
</script>
<template>
  <div v-if="rep" class="cc-card"><div class="cc-label">Imported from Pathbuilder</div>
    <div class="row items-center"><div class="col">{{ left ? `${left} left to look at` : 'Everything looked at' }}</div><q-btn outline dense no-caps class="q-px-sm" label="Import report" @click="imp.report = true" /></div></div>
</template>
