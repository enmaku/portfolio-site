<script setup>
// Variant A, "Planner · sheet · reference": the Pathbuilder arrangement, kept honest. The sheet is always the middle of the screen;
// a collapsible planner is the left q-drawer; tabbed reference on the right. Choices open in a q-dialog picker over the sheet.
import { ref } from 'vue'
import TopBar from './TopBar.vue'
import SheetBits from './SheetBits.vue'
import RefTabs from './RefTabs.vue'
import PlanList from './PlanList.vue'
const plan = ref(true)
</script>
<template>
  <q-layout container view="hHh lpR fFf" class="absolute-full">
    <TopBar plan-toggle @plan="plan = !plan" />
    <q-drawer v-model="plan" side="left" bordered :width="260" :breakpoint="0"><q-scroll-area class="fit"><div class="cc-label text-center q-pt-sm">Plan</div><PlanList /></q-scroll-area></q-drawer>
    <q-page-container>
      <q-page class="row no-wrap q-pa-sm q-gutter-sm">
        <div class="column q-gutter-sm" style="width:540px;flex:none">
          <div class="cc-card"><SheetBits part="header" /></div>
          <div class="cc-card"><SheetBits part="vitals" /></div>
          <div class="cc-card"><div class="cc-label">Skills</div><SheetBits part="skills" /></div>
        </div>
        <div class="col" style="min-width:0;height:calc(100vh - 110px)"><RefTabs /></div>
      </q-page>
    </q-page-container>
  </q-layout>
</template>
