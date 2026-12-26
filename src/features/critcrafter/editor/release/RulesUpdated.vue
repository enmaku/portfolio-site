<script setup>
// #759: what a rules update changed in the open character, one line that expands. Or, after a rollback, why it is read-only.
import { computed } from 'vue'
import { state, view } from '../store/index.js'
import { lib } from '../library/library.js'
import { summaryLine } from './summary.js'
const readonly = computed(() => lib.locks[lib.openId] === 'readonly')
// Visitors of a viewer link never see it (#709).
const report = computed(() => (lib.openId !== 'shared' && !readonly.value ? state.upgrade : null))
const unknown = computed(() => (readonly.value && view.value ? [...new Set(view.value.unresolved.map((x) => x.name))] : []))
</script>
<template>
  <div v-if="readonly" role="status" class="cc-rulesbar bg-grey-9 q-px-md q-py-sm">
    <q-icon name="visibility" color="warning" size="18px" class="q-mr-sm" />Read-only: this character was saved with newer rules that have since been withdrawn. Nothing you change here is kept.
    <div v-if="unknown.length" class="q-mt-xs">Unresolved: {{ unknown.join(', ') }}</div>
  </div>
  <div v-else-if="report" class="cc-rulesbar bg-grey-9 row no-wrap items-start">
    <q-expansion-item class="col" dense header-class="text-info" icon="update" :label="summaryLine(report)">
      <div class="q-px-md q-pb-sm cc-ruleslist" tabindex="0" role="group" aria-label="What the rules update changed">
        <template v-if="report.renamed.length"><div class="text-weight-bold q-mt-xs">Renamed</div>
          <div v-for="r in report.renamed" :key="r.from + r.to">{{ r.from }} → {{ r.to }}</div></template>
        <template v-if="report.numbers?.length"><div class="text-weight-bold q-mt-xs">Numbers changed</div>
          <div v-for="n in report.numbers" :key="n.key">{{ n.label }}: {{ n.from }} → {{ n.to }}</div></template>
        <template v-if="report.unresolved.length"><div class="text-weight-bold q-mt-xs">Unresolved</div>
          <div v-for="name in report.unresolved" :key="name">{{ name }}</div></template>
        <div v-if="report.numbers === null" class="q-mt-xs">Numbers couldn't be compared: this character had no up-to-date saved numbers.</div>
      </div>
    </q-expansion-item>
    <q-btn flat round dense icon="close" class="q-ma-xs" aria-label="Dismiss rules update" @click="state.upgrade = null" />
  </div>
</template>
<style scoped>
.cc-rulesbar { font-size:13px; border-top:1px solid rgba(255,255,255,.12) }
.cc-ruleslist { max-height:40vh; overflow:auto }
</style>
