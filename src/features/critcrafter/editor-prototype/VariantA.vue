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
// #664 level-up flow: ?lvl=A (planner + attention list), B (guided level-up in the drawer), C (level strip + consequences first).
import { watch } from 'vue'
import { lv } from '../levelup-prototype/build.js'
import AttentionList from '../levelup-prototype/AttentionList.vue'
import GuideDrawer from '../levelup-prototype/GuideDrawer.vue'
import LevelStrip from '../levelup-prototype/LevelStrip.vue'
import ElsewhereList from '../choices-prototype/ElsewhereList.vue' // #669 take C
// #663 pets prototype: ?pets=A (Pets tab), B (switch creature: the screen swaps to the pet), C (pet column + builder).
import PetSheetB from '../pets-prototype/PetSheetB.vue'
import PetRailC from '../pets-prototype/PetRailC.vue'
import PetBuilderC from '../pets-prototype/PetBuilderC.vue'
import { imp } from '../import-prototype/imp.js' // #698
import ReportB from '../import-prototype/ReportB.vue'
const petMode = computed(() => state.petVariant === 'B' && state.petFocus !== 'self')
import { alone, gone } from '../view-prototype/view.js' // #709: take B has no planner; its Build tab lists the choices
const plan = ref(true)
const $q = useQuasar()
// A and B: a change that flags other choices says so in a toast (C asked before applying).
watch(() => lv.broke?.at, () => {
  const b = lv.broke
  if (!b || lv.variant === 'C') return
  const n = b.broken.length; const g = b.gone.length
  $q.notify({ message: `${b.label}`, caption: [n ? `${n} other choice${n > 1 ? 's' : ''} flagged` : '', g ? `${g} granted slot${g > 1 ? 's' : ''} removed` : ''].filter(Boolean).join(' · '), icon: 'warning', color: 'grey-9', timeout: 4000, position: 'top',
    actions: lv.variant === 'A' && n ? [{ label: 'Show', color: 'amber', handler: () => { plan.value = true } }] : [] })
})
watch(() => lv.guide, (g) => { if (g) plan.value = true })
// Wide screens split the reference panel in two; below this it recombines into one tabbed column (tablets, small laptops).
const split = computed(() => $q.screen.width >= 1600)
const LEFT = computed(() => ['Weapons', 'Defense', 'Gear', ...(state.petVariant === 'A' ? ['Pets'] : [])])
// #666 variant C adds a Conditions tab at the front of the right half.
const RIGHT = computed(() => [...(state.condVariant === 'C' ? ['Conditions'] : []), 'Spells', 'Feats', 'Actions', 'Details', ...(alone.value ? ['Build'] : [])])
const ALL = computed(() => [...(state.condVariant === 'C' ? ['Conditions'] : []), ...LEFT.value, 'Spells', 'Feats', 'Actions', 'Details', ...(alone.value ? ['Build'] : [])])
</script>
<template>
  <q-layout container view="hHh lpR fFf" class="absolute-full">
    <TopBar plan-toggle @plan="plan = !plan" />
    <q-drawer v-if="!alone" v-model="plan" side="left" bordered :width="lv.guide ? 360 : 280" :breakpoint="0">
      <GuideDrawer v-if="lv.guide" />
      <q-scroll-area v-else class="fit"><div class="cc-label text-center q-pt-sm">{{ petMode ? 'Plan · ' + state.pets[state.petFocus].name : 'Plan' }}</div>
        <LevelStrip v-if="lv.variant === 'C' && !petMode" />
        <ReportB v-if="imp.take === 'B' && !petMode" /><AttentionList v-if="!gone && lv.variant === 'A' && !petMode" /><ElsewhereList v-if="!gone && !petMode" />
        <PetSheetB v-if="petMode" part="plan" /><PlanList v-else /></q-scroll-area>
    </q-drawer>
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
          <div class="col" style="height:100%;min-width:0"><RefTabs :key="'l' + LEFT.length" :tabs="LEFT" /></div>
          <div class="col" style="height:100%;min-width:0"><RefTabs :key="'r' + RIGHT.length" :tabs="RIGHT" /></div>
        </template>
        <div v-else class="col" style="height:100%;min-width:0"><RefTabs :key="'all' + ALL.length" :tabs="ALL" /></div>
      </q-page>
    </q-page-container>
    <PetBuilderC />
  </q-layout>
</template>
