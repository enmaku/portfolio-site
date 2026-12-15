<script setup>
// Variant A, "Planner · sheet · reference": the Pathbuilder arrangement, kept honest. The character sheet is always the middle
// of the screen; a collapsible planner is on the left; tabbed reference on the right. Choices open in a picker over the sheet.
import { ref } from 'vue'
import TopBar from './TopBar.vue'
import SheetBits from './SheetBits.vue'
import RefTabs from './RefTabs.vue'
import PlanList from './PlanList.vue'
const plan = ref(true)
</script>
<template>
  <div style="display:contents">
    <TopBar plan-toggle @plan="plan = !plan" />
    <div class="main">
      <div v-if="plan" class="scroll" style="width:250px;padding:8px;border-right:1px solid var(--line);flex:none"><h3 style="text-align:center">Plan</h3><PlanList /></div>
      <div class="scroll" style="width:430px;padding:10px;flex:none;display:flex;flex-direction:column;gap:10px">
        <div class="panel"><SheetBits part="header" /></div>
        <div class="panel"><SheetBits part="vitals" /></div>
        <div class="panel"><h3>Skills</h3><SheetBits part="skills" /></div>
      </div>
      <div class="grow" style="padding:10px;min-width:0"><RefTabs /></div>
    </div>
  </div>
</template>
