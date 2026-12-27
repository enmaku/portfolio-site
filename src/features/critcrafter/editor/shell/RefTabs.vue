<script setup>
// The tabbed reference panel: what you use at the table. Each tab is its own component.
import { ref, watch } from 'vue'
import { QScrollArea } from 'quasar'
import { state, todos, issues } from '../store/index.js'
import { petTodos } from '../pets/pets.js'
import { ro } from '../viewerLink/view.js' // #709
import WeaponsTab from '../gear/WeaponsTab.vue'
import DefenseTab from '../gear/DefenseTab.vue'
import GearTab from '../gear/GearTab.vue'
import PetsTab from '../pets/PetsTab.vue'
import SpellsTab from '../spells/SpellsTab.vue'
import FeatsTab from '../plan/FeatsTab.vue'
import ActionsTab from './ActionsTab.vue'
import DetailsTab from '../plan/DetailsTab.vue'
import ReviewPanel from '../importing/ReviewPanel.vue'
// `flow`: the pane sizes to its content and the page scrolls it, as it does when it wraps under the sheet (#1027).
const props = defineProps({
  tabs: { type: Array, required: true },
  flow: { type: Boolean, default: false }
})
const waiting = (t) => (ro.value ? 0 : t === 'Feats' ? todos.value.length + issues.value.length : t === 'Pets' ? petTodos.value.length : 0)
const nameOf = (t) => (waiting(t) ? `${t}, ${waiting(t)} to look at` : t)
const tab = ref(props.tabs[0])
// The tab header stays put and only the panel scrolls; a newly chosen tab starts at the top. In flow the pane sizes to
// its content and the page scrolls it (#1027), so its heading is brought back into view instead.
const scroller = ref(null)
const root = ref(null)
watch(tab, () => {
  if (props.flow) root.value?.scrollIntoView({ block: 'start', inline: 'nearest' })
  else scroller.value?.setScrollPosition('vertical', 0)
})
watch(() => state.refTabReq, (t) => { if (t && props.tabs.includes(t)) { tab.value = t; state.refTabReq = null } }, { immediate: true })
</script>
<template>
  <div ref="root" class="column no-wrap" :style="flow ? '' : 'height:100%'">
    <q-tabs v-model="tab" dense align="left" class="col-auto q-px-sm q-pt-sm" active-color="primary" indicator-color="primary" narrow-indicator>
      <q-tab v-for="t in tabs" :key="t" :name="t" no-caps :label="t" :aria-label="nameOf(t)">
        <!-- #808: the count is drawn, not written: axe matches a control's visible words against its name, and a tab name that
             leaves the count out (`Feats, 9 to look at`) would be the one violation less wordy names cannot avoid. -->
        <q-badge v-if="waiting(t)" aria-hidden="true" color="warning" text-color="black" floating class="ep-wait" :data-n="waiting(t)" />
      </q-tab>
    </q-tabs>
    <q-separator />
    <!-- Flow: a plain box, so the panes inside it are as tall as their rows and the page scrolls them. -->
    <component :is="flow ? 'div' : QScrollArea" ref="scroller" :class="flow ? '' : 'col'">
    <q-tab-panels v-model="tab" :animated="!flow" class="bg-transparent q-px-sm q-pb-sm">
      <q-tab-panel name="Weapons" class="q-pa-sm"><WeaponsTab /></q-tab-panel>
      <q-tab-panel name="Defense" class="q-pa-sm"><DefenseTab /></q-tab-panel>
      <q-tab-panel name="Gear" class="q-pa-sm"><GearTab /></q-tab-panel>
      <q-tab-panel name="Pets" class="q-pa-sm"><PetsTab /></q-tab-panel>
      <q-tab-panel name="Spells" class="q-pa-sm"><SpellsTab /></q-tab-panel>
      <q-tab-panel name="Feats" class="q-pa-sm"><FeatsTab /></q-tab-panel>
      <q-tab-panel name="Actions" class="q-pa-sm"><ActionsTab /></q-tab-panel>
      <q-tab-panel name="Details" class="q-pa-sm"><DetailsTab /><ReviewPanel /></q-tab-panel>
    </q-tab-panels>
    </component>
  </div>
</template>
