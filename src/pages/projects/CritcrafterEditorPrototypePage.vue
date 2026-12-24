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
import EditModDialog from '../../features/critcrafter/editor-prototype/EditModDialog.vue'
import SpellPicker from '../../features/critcrafter/editor-prototype/SpellPicker.vue'
import SlotTableDialog from '../../features/critcrafter/editor-prototype/SlotTableDialog.vue'
import { sp } from '../../features/critcrafter/editor-prototype/spells.js'
import HpDialog from '../../features/critcrafter/editor-prototype/HpDialog.vue'
import InspectorPanel from '../../features/critcrafter/editor-prototype/InspectorPanel.vue'
// #666 conditions prototype: ?cond=A|B|C picks where conditions live (A header strip + picker, B sheet card, C board tab).
import CondPicker from '../../features/critcrafter/conditions-prototype/CondPicker.vue'
import OfferDialog from '../../features/critcrafter/conditions-prototype/OfferDialog.vue'
import CondSwatches from '../../features/critcrafter/conditions-prototype/CondSwatches.vue'
// #663 pets: A (the Pets tab) is the decision; ?pets=B|C still shows the rejected layouts.
// #664 level-up and creation flow: ?lvl=A|B|C, switched from the floating bar (arrow keys too).
import StepDialog from '../../features/critcrafter/levelup-prototype/StepDialog.vue'
import RippleDialog from '../../features/critcrafter/levelup-prototype/RippleDialog.vue'
import QuickStart from '../../features/critcrafter/levelup-prototype/QuickStart.vue'
import { lv, startGuide } from '../../features/critcrafter/levelup-prototype/build.js'
// #668 gear and inventory: ?gear=A|B|C (floating bar or arrow keys). The level-up switcher is no longer mounted (A decided);
// ?lvl=B|C still works by URL.
import { gs } from '../../features/critcrafter/gear-prototype/gear.js'
import ItemPicker from '../../features/critcrafter/gear-prototype/ItemPicker.vue'
import ItemDialog from '../../features/critcrafter/gear-prototype/ItemDialog.vue'
import AttachSpells from '../../features/critcrafter/gear-prototype/AttachSpells.vue'
// #669 choices the level-up flow left out: take A (every choice is a plan step) is decided. ?ch=B|C still shows the
// rejected takes; their floating switcher (ChSwitcher.vue) is no longer mounted, and the gear bar is back.
import { cx, presetCh, startSync } from '../../features/critcrafter/choices-prototype/choices.js'
import LearnDialog from '../../features/critcrafter/choices-prototype/LearnDialog.vue'
import { syncGrants } from '../../features/critcrafter/levelup-prototype/build.js'
// #675 variant rules: take D is decided (B's per-level group with its header, plus colour-tinted rows). ?var=A|B|C still
// shows the rejected takes; their floating switcher (VarSwitcher.vue) is no longer mounted, and the gear bar is back.
// Level up and Imported start with Free Archetype and Ancestry Paragon on and picks in their slots.
import { vs } from '../../features/critcrafter/variants-prototype/variants.js'
import OffDialog from '../../features/critcrafter/variants-prototype/OffDialog.vue'
// #673 rune editing: take A (slot board) is decided. ?runes=B|C still shows the rejected takes; their floating switcher
// (RuneSwitcher.vue, with the rune demo buttons) is no longer mounted, and the gear bar is back.
import GearSwitcher from '../../features/critcrafter/gear-prototype/GearSwitcher.vue'
import RunesDialog from '../../features/critcrafter/runes-prototype/RunesDialog.vue'
import RuneSlotPicker from '../../features/critcrafter/runes-prototype/RuneSlotPicker.vue'
import TransferDialog from '../../features/critcrafter/runes-prototype/TransferDialog.vue'
import { rs } from '../../features/critcrafter/runes-prototype/runes.js'
const VAR = ['A', 'B', 'C', 'D']

const route = useRoute(); const router = useRouter()
const char = computed({ get: () => (['new', 'levelup', 'import'].includes(route.query.char) ? route.query.char : 'levelup'), set: (v) => setQ('char', v) })
const LVL = ['A', 'B', 'C']
const lvl = computed(() => (LVL.includes(route.query.lvl) ? route.query.lvl : 'A'))
// A new character starts the variant's creation flow: A the planner's "Start here", B the guided steps, C the quick form.
const CH = ['A', 'B', 'C']
const chV = computed(() => (CH.includes(route.query.ch) ? route.query.ch : 'A'))
const varV = computed(() => (VAR.includes(route.query.var) ? route.query.var : 'D'))
function begin() {
  cx.variant = chV.value
  vs.variant = varV.value; vs.offDialog = null
  state.ch = presetCh(char.value)
  loadPreset(char.value)
  // #669: feats with a choice inside them. Level-up: Assurance with its skill still open. Imported: Additional Lore and Adapted Cantrip, answered.
  const sl = (id) => state.slots.find((x) => x.id === id)
  if (char.value === 'levelup') sl('sf2').value = 'Assurance'
  if (char.value === 'import') { sl('sf2').value = 'Additional Lore'; state.ch.subs['sf2:Additional Lore'] = 'Engineering Lore'; state.ch.subs['af1:Adapted Cantrip'] = 'Produce Flame' }
  syncGrants()
  // #675: Free Archetype and Ancestry Paragon on, with picks (General Training in a paragon slot grants a general feat).
  if (char.value !== 'new') {
    const imp = char.value === 'import'
    state.variants.freeArchetype = true; state.variants.ancestryParagon = true
    if (imp) state.variantsFromImport = ['freeArchetype', 'ancestryParagon']
    syncGrants()
    const put = (vals) => { for (const [id, v] of Object.entries(vals)) { const x = sl(id); if (x) { x.value = v; x.imported = imp } } }
    put({ fa2: 'Linguist Dedication', fa4: 'Spot Translate', ap1: 'Cooperative Nature', ap3: 'General Training' })
    syncGrants()
    put({ 'g:ap3': 'Incredible Initiative' })
    if (!imp) { sl('fa6').value = 'Scroll Trickster Dedication' }
    syncGrants()
  }
  state.history = []
  lv.variant = lvl.value
  if (char.value === 'new' && lvl.value === 'B') startGuide(1, { creating: true })
  if (char.value === 'new' && lvl.value === 'C') lv.quick = true
}
watch([char, lvl, chV, varV], begin, { immediate: true })
startSync()
const GEAR = ['A', 'B', 'C']
const gearV = computed(() => (GEAR.includes(route.query.gear) ? route.query.gear : 'A'))
watch(gearV, (v) => { gs.variant = v }, { immediate: true })
const cycleGear = (d) => setQ('gear', GEAR[(GEAR.indexOf(gearV.value) + d + GEAR.length) % GEAR.length])
const RUNESV = ['A', 'B', 'C']
const runesV = computed(() => (RUNESV.includes(route.query.runes) ? route.query.runes : 'A'))
watch(runesV, (v) => { rs.variant = v; rs.order = [] }, { immediate: true })
const COND = ['A', 'B', 'C']
watch(() => route.query.nums, (v) => { state.numStyle = v === 'stroke' || v === 'white' ? v : 'fill' }, { immediate: true })
watch(() => route.query.cond, (v) => { state.condVariant = COND.includes(v) ? v : 'A' }, { immediate: true })
const PETV = ['A', 'B', 'C']
watch(() => route.query.pets, (v) => { state.petVariant = PETV.includes(v) ? v : 'A'; state.petFocus = 'self' }, { immediate: true })
// #667: a number with several conditions cycles through them (E, the decision). The switcher was removed; ?multi=A|B|C|D still
// shows the rejected takes. ?load=tie|stack|pile|rainbow applies a test set.
const MULTI = ['A', 'B', 'C', 'D', 'E']
watch(() => route.query.multi, (v) => { state.multi = MULTI.includes(v) ? v : 'E' }, { immediate: true })
const c = (id, value) => ({ id, value })
const LOADS = {
  tie: [c('frightened', 2), c('sickened', 2)],
  stack: [c('off-guard'), c('frightened', 2), c('sickened', 1)],
  pile: [c('prone'), c('enfeebled', 2), c('clumsy', 1), c('drained', 2), c('stupefied', 1), c('frightened', 1)],
  // As many conditions as possible behind as many different mixes of numbers.
  rainbow: [c('frightened', 1), c('sickened', 2), c('stupefied', 3), c('clumsy', 2), c('enfeebled', 2), c('drained', 1), c('fatigued'), c('fascinated'), c('deafened'), c('unconscious'), c('prone'), c('encumbered')],
  clear: [],
}
function load(k) { const set = () => LOADS[k].map((x) => ({ ...x })); state.conds = { self: set(), companion: set(), eidolon: set(), familiar: set() } }
// After the character preset above, which clears conditions.
watch([char, () => route.query.load], ([, k]) => { if (LOADS[k]) load(k) }, { immediate: true })
const $q = useQuasar()
watch(() => state.notice, (m) => { if (m) { $q.notify({ message: m, icon: 'backpack', timeout: 2200, position: 'top' }); state.notice = '' } })
function setQ(k, v) { router.replace({ query: { ...route.query, [k]: v } }) }
function onKey(e) {
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || e.target.isContentEditable) return
  if (e.key === 'Escape') { state.inspect = null }
  if (!state.picking && !state.petChoice && !lv.ripple && !lv.guide && !gs.picker && !gs.detail && !rs.pick && !rs.transfer && !gs.runes && !gs.attach && !state.settingsOpen && !cx.learnFor && !cx.detailsOpen && !vs.offDialog && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) cycleGear(e.key === 'ArrowLeft' ? -1 : 1)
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
      <VariantA :key="char + lvl + chV + varV" />
    </div>
    <StepDialog v-if="state.picking || state.petChoice" />
    <RippleDialog />
    <QuickStart />
    <GearSwitcher :current="gearV" @cycle="cycleGear" />
    <OffDialog />
    <LearnDialog v-if="cx.learnFor" :key="cx.learnFor" />
    <ItemPicker v-if="gs.picker" :key="JSON.stringify(gs.picker)" />
    <ItemDialog />
    <AttachSpells />
    <RunesDialog />
    <RuneSlotPicker v-if="rs.pick" :key="JSON.stringify(rs.pick)" />
    <TransferDialog v-if="rs.transfer" :key="JSON.stringify(rs.transfer)" />
    <InspectorPanel />
    <EditModDialog />
    <SpellPicker v-if="sp.pickFor" :key="JSON.stringify(sp.pickFor)" />
    <SlotTableDialog />
    <HpDialog />
    <CondPicker />
    <OfferDialog />
  </div>
</template>
