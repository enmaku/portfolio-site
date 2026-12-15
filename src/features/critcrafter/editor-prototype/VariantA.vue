<script setup>
// Variant A, "Planner · sheet · reference": the Pathbuilder arrangement, kept honest. The sheet is always the middle of the screen;
// a collapsible planner is the left q-drawer; tabbed reference on the right. Choices open in a q-dialog picker over the sheet.
import { ref, computed } from 'vue'
import { useQuasar } from 'quasar'
import TopBar from './TopBar.vue'
import SheetBits from './SheetBits.vue'
import RefTabs from './RefTabs.vue'
import PlanList from './PlanList.vue'
const plan = ref(true)
const $q = useQuasar()
// Wide screens split the reference panel in two; below this it recombines into one tabbed column (tablets, small laptops).
const split = computed(() => $q.screen.width >= 1600)
const LEFT = ['Weapons', 'Defense', 'Gear']
const RIGHT = ['Spells', 'Feats', 'Actions', 'Details']
</script>
<template>
  <q-layout container view="hHh lpR fFf" class="absolute-full">
    <TopBar plan-toggle @plan="plan = !plan" />
    <q-drawer v-model="plan" side="left" bordered :width="260" :breakpoint="0"><q-scroll-area class="fit"><div class="cc-label text-center q-pt-sm">Plan</div><PlanList /></q-scroll-area></q-drawer>
    <q-page-container>
      <q-page class="row no-wrap" :style-fn="(off, h) => ({ height: h - off + 'px', overflow: 'hidden' })">
        <q-scroll-area class="col-auto" style="width:556px;height:100%">
          <div class="column q-gutter-sm q-pa-sm" style="width:540px">
            <div class="cc-card"><SheetBits part="header" /></div>
            <div class="cc-card"><SheetBits part="vitals" /></div>
            <div class="cc-card"><div class="cc-label">Skills</div><SheetBits part="skills" /></div>
          </div>
        </q-scroll-area>
        <template v-if="split">
          <q-scroll-area class="col" style="height:100%"><div class="q-pa-sm"><RefTabs :key="'l'" flow :tabs="LEFT" /></div></q-scroll-area>
          <q-scroll-area class="col" style="height:100%"><div class="q-pa-sm"><RefTabs :key="'r'" flow :tabs="RIGHT" /></div></q-scroll-area>
        </template>
        <q-scroll-area v-else class="col" style="height:100%"><div class="q-pa-sm"><RefTabs flow /></div></q-scroll-area>
      </q-page>
    </q-page-container>
  </q-layout>
</template>
