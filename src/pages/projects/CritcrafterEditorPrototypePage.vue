<script setup>
/**
 * PROTOTYPE, THROWAWAY (wayfinder ticket "What does the desktop editor's layout and flow look like").
 * Rev 3: reference-first (the editor is a character reference first and a builder second, as Pathbuilder is), and built entirely
 * from Quasar components (q-layout, q-header, q-drawer, q-tabs, q-dialog, q-list, q-btn ...) because the real editor will be Quasar.
 * Three variants on one dev-only route: ?variant=A|B|C (toggle in the top strip, or arrow keys).
 * Character: ?char=levelup (default, imported to level 4, levelling to 5) | new (blank level 1) | import (full imported level 5).
 * Hand-fed illustrative data and a toy engine; nothing here is verified PF2e rules. In-memory only.
 */
import { computed, onBeforeUnmount, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import '../../features/critcrafter/editor-prototype/proto.css'
import { loadPreset, state } from '../../features/critcrafter/editor-prototype/store.js'
import VariantA from '../../features/critcrafter/editor-prototype/VariantA.vue'
import VariantB from '../../features/critcrafter/editor-prototype/VariantB.vue'
import VariantC from '../../features/critcrafter/editor-prototype/VariantC.vue'
import PickerModal from '../../features/critcrafter/editor-prototype/PickerModal.vue'
import InspectorPanel from '../../features/critcrafter/editor-prototype/InspectorPanel.vue'

const route = useRoute(); const router = useRouter()
const KEYS = ['A', 'B', 'C']
const variant = computed({ get: () => (KEYS.includes(route.query.variant) ? route.query.variant : 'A'), set: (v) => setQ('variant', v) })
const char = computed({ get: () => (['new', 'levelup', 'import'].includes(route.query.char) ? route.query.char : 'levelup'), set: (v) => setQ('char', v) })
watch(char, (c) => loadPreset(c), { immediate: true })
function setQ(k, v) { router.replace({ query: { ...route.query, [k]: v } }) }
function step(d) { variant.value = KEYS[(KEYS.indexOf(variant.value) + d + 3) % 3] }
function onKey(e) {
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return
  if (e.key === 'ArrowLeft') step(-1)
  if (e.key === 'ArrowRight') step(1)
  if (e.key === 'Escape') { state.picking = null; state.inspect = null }
}
onMounted(() => window.addEventListener('keydown', onKey)); onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>
<template>
  <div class="column no-wrap" style="height:100vh">
    <q-bar dense class="bg-amber-10 text-white">
      <span>PROTOTYPE · illustrative data, toy engine</span><q-space />
      <q-btn-toggle v-model="char" dense no-caps unelevated toggle-color="primary" color="grey-9" :options="[{ label: 'New (level 1)', value: 'new' }, { label: 'Level up (4 to 5)', value: 'levelup' }, { label: 'Imported (level 5)', value: 'import' }]" />
      <q-space />
      <q-btn-toggle v-model="variant" dense no-caps unelevated toggle-color="primary" color="grey-9" :options="[{ label: 'A · Planner · sheet · reference', value: 'A' }, { label: 'B · Full sheet', value: 'B' }, { label: 'C · Sections', value: 'C' }]" />
    </q-bar>
    <div class="col relative-position">
      <VariantA v-if="variant === 'A'" :key="char" />
      <VariantB v-else-if="variant === 'B'" :key="char" />
      <VariantC v-else :key="char" />
    </div>
    <PickerModal v-if="state.picking" :key="state.picking" />
    <InspectorPanel />
  </div>
</template>
