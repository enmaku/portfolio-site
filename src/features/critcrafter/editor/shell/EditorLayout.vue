<script setup>
// Planner, sheet, reference: the Pathbuilder arrangement, kept honest. The sheet is always the middle of the screen; a
// collapsible planner is the left q-drawer; tabbed reference on the right. Choices open in a q-dialog picker over the sheet.
import { ref, computed, watch } from 'vue'
import { useQuasar } from 'quasar'
import TopBar from './TopBar.vue'
import SheetHeader from './SheetHeader.vue'
import SheetVitals from './SheetVitals.vue'
import SheetSkills from './SheetSkills.vue'
import RefTabs from './RefTabs.vue'
import PlanList from '../plan/PlanList.vue'
import AttentionList from '../plan/AttentionList.vue'
import ImportReport from '../importing/ImportReport.vue' // #698
import { lv } from '../store/index.js'
import { ro } from '../viewerLink/view.js' // #709
const plan = ref(true)
const $q = useQuasar()
// A change that flags other choices says so in a toast.
watch(() => lv.broke?.at, () => {
  const b = lv.broke
  if (!b) return
  const n = b.broken.length; const g = b.gone.length
  $q.notify({ message: `${b.label}`, caption: [n ? `${n} other choice${n > 1 ? 's' : ''} flagged` : '', g ? `${g} granted slot${g > 1 ? 's' : ''} removed` : ''].filter(Boolean).join(' · '), icon: 'warning', color: 'grey-9', timeout: 4000, position: 'top',
    actions: n ? [{ label: 'Show', color: 'amber', handler: () => { plan.value = true } }] : [] })
})
// Wide screens split the reference panel in two; below this it recombines into one tabbed column (tablets, small laptops).
const split = computed(() => $q.screen.width >= 1600)
const LEFT = ['Weapons', 'Defense', 'Gear', 'Pets']
const RIGHT = ['Spells', 'Feats', 'Actions', 'Details']
</script>
<template>
  <q-layout container view="hHh lpR fFf" class="absolute-full">
    <TopBar @plan="plan = !plan" />
    <q-drawer v-model="plan" side="left" bordered :width="280" :breakpoint="0">
      <q-scroll-area class="fit"><div class="cc-label text-center q-pt-sm">Plan</div>
        <ImportReport /><AttentionList v-if="!ro" />
        <PlanList /></q-scroll-area>
    </q-drawer>
    <q-page-container>
      <q-page class="row no-wrap" :style-fn="(off, h) => ({ height: h - off + 'px', overflow: 'hidden' })">
        <q-scroll-area class="col-auto" style="width:556px;height:100%">
          <div class="column q-gutter-sm q-pa-sm" style="width:540px">
            <div class="cc-card"><SheetHeader /></div>
            <div class="cc-card"><SheetVitals /></div>
            <div class="cc-card"><div class="cc-label">Skills</div><SheetSkills /></div>
          </div>
        </q-scroll-area>
        <template v-if="split">
          <div class="col" style="height:100%;min-width:0"><RefTabs key="left" :tabs="LEFT" /></div>
          <div class="col" style="height:100%;min-width:0"><RefTabs key="right" :tabs="RIGHT" /></div>
        </template>
        <div v-else class="col" style="height:100%;min-width:0"><RefTabs key="all" :tabs="[...LEFT, ...RIGHT]" /></div>
      </q-page>
    </q-page-container>
  </q-layout>
</template>
