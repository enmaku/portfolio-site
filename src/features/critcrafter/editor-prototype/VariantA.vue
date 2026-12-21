<script setup>
// Variant A, "Planner · sheet · reference": the Pathbuilder arrangement, kept honest. The sheet is always the middle of the screen;
// a collapsible planner is the left q-drawer; tabbed reference on the right. Choices open in a q-dialog picker over the sheet.
import { ref, computed } from 'vue'
import { useQuasar } from 'quasar'
import TopBar from './TopBar.vue'
import SheetBits from './SheetBits.vue'
import RefTabs from './RefTabs.vue'
import PlanList from './PlanList.vue'
import CondCard from '../conditions-prototype/CondCard.vue'
import { state } from './store.js'
// #663 pets prototype: ?pets=A (Pets tab), B (switch creature: the screen swaps to the pet), C (pet column + builder).
import PetSheetB from '../pets-prototype/PetSheetB.vue'
import PetRailC from '../pets-prototype/PetRailC.vue'
import PetBuilderC from '../pets-prototype/PetBuilderC.vue'
const petMode = computed(() => state.petVariant === 'B' && state.petFocus !== 'self')
const plan = ref(true)
const $q = useQuasar()
// Wide screens split the reference panel in two; below this it recombines into one tabbed column (tablets, small laptops).
const split = computed(() => $q.screen.width >= 1600)
const LEFT = computed(() => ['Weapons', 'Defense', 'Gear', ...(state.petVariant === 'A' ? ['Pets'] : [])])
// #666 variant C adds a Conditions tab at the front of the right half.
const RIGHT = computed(() => [...(state.condVariant === 'C' ? ['Conditions'] : []), 'Spells', 'Feats', 'Actions', 'Details'])
const ALL = computed(() => [...(state.condVariant === 'C' ? ['Conditions'] : []), ...LEFT.value, 'Spells', 'Feats', 'Actions', 'Details'])
</script>
<template>
  <q-layout container view="hHh lpR fFf" class="absolute-full">
    <TopBar plan-toggle @plan="plan = !plan" />
    <q-drawer v-model="plan" side="left" bordered :width="260" :breakpoint="0"><q-scroll-area class="fit"><div class="cc-label text-center q-pt-sm">{{ petMode ? 'Plan · ' + state.pets[state.petFocus].name : 'Plan' }}</div><PetSheetB v-if="petMode" part="plan" /><PlanList v-else /></q-scroll-area></q-drawer>
    <q-page-container>
      <q-page class="row no-wrap" :style-fn="(off, h) => ({ height: h - off + 'px', overflow: 'hidden' })">
        <q-scroll-area class="col-auto" style="width:556px;height:100%">
          <div class="column q-gutter-sm q-pa-sm" style="width:540px">
            <PetSheetB v-if="state.petVariant === 'B'" part="switch" />
            <PetSheetB v-if="petMode" part="sheet" />
            <template v-else>
            <div class="cc-card"><SheetBits part="header" /></div>
            <div class="cc-card"><SheetBits part="vitals" /></div>
            <div v-if="state.condVariant === 'B'" class="cc-card"><CondCard who="self" /></div>
            <div class="cc-card"><div class="cc-label">Skills</div><SheetBits part="skills" /></div>
            </template>
          </div>
        </q-scroll-area>
        <q-scroll-area v-if="state.petVariant === 'C'" class="col-auto" style="width:300px;height:100%"><div class="q-pa-sm" style="width:290px"><PetRailC /></div></q-scroll-area>
        <q-scroll-area v-if="petMode" class="col" style="height:100%"><div class="q-pa-sm"><PetSheetB part="ref" /></div></q-scroll-area>
        <template v-else-if="split">
          <q-scroll-area class="col" style="height:100%"><div class="q-pa-sm"><RefTabs :key="'l' + LEFT.length" flow :tabs="LEFT" /></div></q-scroll-area>
          <q-scroll-area class="col" style="height:100%"><div class="q-pa-sm"><RefTabs :key="'r' + RIGHT.length" flow :tabs="RIGHT" /></div></q-scroll-area>
        </template>
        <q-scroll-area v-else class="col" style="height:100%"><div class="q-pa-sm"><RefTabs :key="'all' + ALL.length" flow :tabs="ALL" /></div></q-scroll-area>
      </q-page>
    </q-page-container>
    <PetBuilderC />
  </q-layout>
</template>
