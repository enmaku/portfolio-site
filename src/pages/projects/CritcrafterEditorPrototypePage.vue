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
import { useQuasar } from 'quasar'
import '../../features/critcrafter/components/critcrafter.css'
import '../../features/critcrafter/editor-prototype/proto.css'
import { loadPreset, state } from '../../features/critcrafter/editor-prototype/store.js'
import VariantA from '../../features/critcrafter/editor-prototype/VariantA.vue'
import PickerModal from '../../features/critcrafter/editor-prototype/PickerModal.vue'
import EditModDialog from '../../features/critcrafter/editor-prototype/EditModDialog.vue'
import SpellPicker from '../../features/critcrafter/editor-prototype/SpellPicker.vue'
import SlotTableDialog from '../../features/critcrafter/editor-prototype/SlotTableDialog.vue'
import { sp } from '../../features/critcrafter/editor-prototype/spells.js'
import HpDialog from '../../features/critcrafter/editor-prototype/HpDialog.vue'
import InspectorPanel from '../../features/critcrafter/editor-prototype/InspectorPanel.vue'
// #666 conditions prototype: ?cond=A|B|C picks where conditions live (A header strip + picker, B sheet card, C board tab).
import CondPicker from '../../features/critcrafter/conditions-prototype/CondPicker.vue'
import OfferDialog from '../../features/critcrafter/conditions-prototype/OfferDialog.vue'
import MultiSwitcher from '../../features/critcrafter/conditions-prototype/MultiSwitcher.vue'
import CondSwatches from '../../features/critcrafter/conditions-prototype/CondSwatches.vue'

const route = useRoute(); const router = useRouter()
const char = computed({ get: () => (['new', 'levelup', 'import'].includes(route.query.char) ? route.query.char : 'levelup'), set: (v) => setQ('char', v) })
watch(char, (c) => loadPreset(c), { immediate: true })
const COND = ['A', 'B', 'C']
watch(() => route.query.nums, (v) => { state.numStyle = v === 'stroke' || v === 'white' ? v : 'fill' }, { immediate: true })
watch(() => route.query.cond, (v) => { state.condVariant = COND.includes(v) ? v : 'A' }, { immediate: true })
// #667: ?multi=A|B|C|D|E picks how a number with several conditions looks; ?load=tie|stack|pile|rainbow applies a test set.
const MULTI = ['A', 'B', 'C', 'D', 'E']
watch(() => route.query.multi, (v) => { state.multi = MULTI.includes(v) ? v : 'A' }, { immediate: true })
const cycle = (d) => setQ('multi', MULTI[(MULTI.indexOf(state.multi) + d + MULTI.length) % MULTI.length])
const c = (id, value) => ({ id, value })
const LOADS = {
  tie: [c('frightened', 2), c('sickened', 2)],
  stack: [c('off-guard'), c('frightened', 2), c('sickened', 1)],
  pile: [c('prone'), c('enfeebled', 2), c('clumsy', 1), c('drained', 2), c('stupefied', 1), c('frightened', 1)],
  // As many conditions as possible behind as many different mixes of numbers. Status penalties don't stack, so this one
  // only shows its range with non-stacking conditions counted (load() turns that on).
  rainbow: [c('frightened', 1), c('sickened', 2), c('stupefied', 3), c('clumsy', 2), c('enfeebled', 2), c('drained', 1), c('fatigued'), c('fascinated'), c('deafened'), c('unconscious'), c('prone'), c('encumbered')],
  clear: [],
}
function load(k) { const set = () => LOADS[k].map((x) => ({ ...x })); state.conds = { self: set(), companion: set(), eidolon: set() }; if (k === 'rainbow') state.multiOpts.losers = true }
// After the character preset above, which clears conditions.
watch([char, () => route.query.load], ([, k]) => { if (LOADS[k]) load(k) }, { immediate: true })
const $q = useQuasar()
watch(() => state.notice, (m) => { if (m) { $q.notify({ message: m, icon: 'backpack', timeout: 2200, position: 'top' }); state.notice = '' } })
function setQ(k, v) { router.replace({ query: { ...route.query, [k]: v } }) }
function onKey(e) {
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || e.target.isContentEditable) return
  if (e.key === 'Escape') { state.picking = null; state.inspect = null }
  if (!state.hpDialog && !state.condPicker && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) cycle(e.key === 'ArrowLeft' ? -1 : 1)
}
onMounted(() => window.addEventListener('keydown', onKey)); onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>
<template>
  <div class="column no-wrap" style="height:100vh">
    <div class="row items-center q-px-md q-py-sm q-gutter-md no-wrap bg-amber-10 text-white">
      <div class="text-subtitle2">PROTOTYPE<span class="gt-md"> · illustrative data, toy engine</span></div><q-space />
      <div class="row items-center q-gutter-sm no-wrap"><span class="text-subtitle2">Character</span>
        <q-btn-toggle v-model="char" no-caps unelevated size="md" toggle-color="white" toggle-text-color="black" color="grey-10" text-color="white" :options="[{ label: 'New (level 1)', value: 'new' }, { label: 'Level up (4 to 5)', value: 'levelup' }, { label: 'Imported (level 5)', value: 'import' }]" /></div>
    </div>
    <div v-if="route.query.swatches" class="col scroll"><CondSwatches /></div>
    <div v-else class="col relative-position">
      <VariantA :key="char" />
    </div>
    <PickerModal v-if="state.picking" :key="state.picking" />
    <InspectorPanel />
    <EditModDialog />
    <SpellPicker v-if="sp.pickFor" :key="JSON.stringify(sp.pickFor)" />
    <SlotTableDialog />
    <HpDialog />
    <CondPicker />
    <OfferDialog />
    <MultiSwitcher :current="state.multi" @cycle="cycle" @load="load" />
  </div>
</template>
