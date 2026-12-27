<script setup>
// Planner, sheet, reference: the Pathbuilder arrangement, kept honest. The sheet is always the middle of the screen; a
// collapsible planner is the left q-drawer; tabbed reference on the right. Choices open in a q-dialog picker over the sheet.
import { ref, computed, watch } from 'vue'
import { useQuasar } from 'quasar'
import TopBar from './TopBar.vue'
import SheetPane from './SheetPane.vue'
import RefTabs from './RefTabs.vue'
import PlanList from '../plan/PlanList.vue'
import AttentionList from '../plan/AttentionList.vue'
import ImportReport from '../importing/ImportReport.vue' // #698
import { lv } from '../store/index.js'
import { ro } from '../viewerLink/view.js' // #709
import { layoutFor } from './layout.js' // #1027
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
// #1027: wide screens split the reference panel in two, smaller laptops keep one tabbed column beside the sheet, and at
// 200% zoom, where such a column would be the last 124px, the reference pane wraps under the sheet and the page scrolls.
const layout = computed(() => layoutFor($q.screen.width))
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
      <q-page :class="layout === 'stacked' ? 'column no-wrap' : 'row no-wrap'" :style-fn="(off, h) => ({ height: h - off + 'px', overflow: 'hidden' })">
        <template v-if="layout === 'stacked'">
          <q-scroll-area class="col cc-stack">
            <div class="column no-wrap cc-stack-rows"><SheetPane /><RefTabs key="stack" :tabs="[...LEFT, ...RIGHT]" flow /></div>
          </q-scroll-area>
        </template>
        <template v-else>
          <q-scroll-area class="col-auto" style="width:556px;height:100%"><SheetPane /></q-scroll-area>
          <template v-if="layout === 'split'">
            <div class="col" style="height:100%;min-width:0"><RefTabs key="left" :tabs="LEFT" /></div>
            <div class="col" style="height:100%;min-width:0"><RefTabs key="right" :tabs="RIGHT" /></div>
          </template>
          <div v-else-if="layout === 'row'" class="col" style="height:100%;min-width:0"><RefTabs key="all" :tabs="[...LEFT, ...RIGHT]" /></div>
        </template>
      </q-page>
    </q-page-container>
  </q-layout>
</template>
