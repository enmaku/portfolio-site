<script setup>
// PROTOTYPE (#675). Floating switcher for the variant-rule takes (arrow keys too), plus shortcuts to the Settings toggles.
// The shortcuts are not part of the design: the toggles live only in the Settings panel (#668). Dev-only route.
import { watch } from 'vue'
import { useQuasar } from 'quasar'
import { state } from '../editor-prototype/store.js'
import { vs, setRule } from './variants.js'
defineProps({ current: { type: String, required: true } })
const emit = defineEmits(['cycle'])
const NAMES = { A: 'Rows in place · flag when off', B: 'Variant group · dormant when off', C: 'Nested · ask when off', D: 'B plus colour-coded rows' }
const $q = useQuasar()
watch(() => vs.toast?.at, () => { const t = vs.toast; if (t) $q.notify({ message: t.message, caption: t.caption, icon: t.attention ? 'warning' : 'tune', color: 'grey-9', timeout: 4500, position: 'top' }) })
const T = [['freeArchetype', 'FA'], ['ancestryParagon', 'AP'], ['pwl', 'PwL']]
</script>
<template>
  <div class="ep-switcher row items-center no-wrap">
    <q-btn flat round dense icon="chevron_left" @click="emit('cycle', -1)" />
    <div class="q-px-sm text-weight-bold text-center" style="min-width:270px">Variants {{ current }} · {{ NAMES[current] }}</div>
    <q-btn flat round dense icon="chevron_right" @click="emit('cycle', 1)" />
    <q-separator vertical class="q-mx-sm" />
    <q-btn v-for="[k, l] in T" :key="k" flat dense no-caps :icon="state.variants[k] ? 'toggle_on' : 'toggle_off'" :text-color="state.variants[k] ? 'teal-4' : 'grey-5'" :label="l" @click="setRule(k, !state.variants[k])"><q-tooltip>Same as the toggle in Settings</q-tooltip></q-btn>
    <q-btn flat dense no-caps icon="settings" label="Settings" @click="state.settingsOpen = true" />
  </div>
</template>
