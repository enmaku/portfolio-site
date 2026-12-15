<script setup>
// Variant B, "Full sheet": everything a player reads at the table on one screen, no tabs, like the paper sheet.
// Planning is a right-hand q-drawer you open when you want it; any item on the sheet is clickable to change it.
import { ref } from 'vue'
import TopBar from './TopBar.vue'
import SheetBits from './SheetBits.vue'
import PlanList from './PlanList.vue'
import RefTabs from './RefTabs.vue'
import { state, engine, fmt, slotStatus } from './store.js'
const plan = ref(false)
const e = engine
</script>
<template>
  <q-layout container view="hHh lpR fFf" class="absolute-full">
    <TopBar plan-toggle @plan="plan = !plan" />
    <q-drawer v-model="plan" side="right" overlay bordered :width="300"><q-scroll-area class="fit"><div class="row items-center q-px-sm q-pt-sm"><div class="text-overline text-primary col">Plan</div><q-btn flat round dense icon="close" @click="plan = false" /></div><PlanList /></q-scroll-area></q-drawer>
    <q-page-container>
      <q-page class="row q-pa-sm q-col-gutter-sm items-start">
        <div class="col-12 col-md-4 column q-gutter-sm">
          <q-card flat bordered><q-card-section class="q-pa-sm"><SheetBits part="header" /></q-card-section></q-card>
          <q-card flat bordered><q-card-section class="q-pa-sm"><SheetBits part="vitals" /></q-card-section></q-card>
          <q-card flat bordered><q-card-section class="q-pa-sm"><div class="text-overline text-primary">Skills</div><SheetBits part="skills" /></q-card-section></q-card>
        </div>
        <div class="col-12 col-md-4 column q-gutter-sm">
          <q-card flat bordered><q-card-section class="q-pa-sm"><div class="text-overline text-primary">Strikes</div>
            <div v-for="w in e.weapons" :key="w.name" class="q-mb-sm"><div class="row items-center"><b class="col">{{ w.name }}</b><q-chip dense color="primary" text-color="white">{{ fmt(w.atk) }}</q-chip><span>{{ w.dmg }}</span></div><div class="text-caption text-grey-5">{{ w.traits.join(', ') }}</div></div></q-card-section></q-card>
          <q-card flat bordered><q-card-section class="q-pa-sm"><div class="text-overline text-primary">Spells · DC {{ e.byKey.spelldc.value }} · attack {{ fmt(e.byKey.spellatk.value) }}</div><div class="text-grey-5">Cantrips</div><div>{{ e.spells.cantrips.join(', ') }}</div>
            <div v-for="(l, r) in e.spells.ranks" :key="r" class="q-mt-xs"><span class="text-grey-5">Rank {{ r }} ({{ e.spells.slots[r] }})</span> {{ l.join(', ') }}</div></q-card-section></q-card>
          <q-card flat bordered><q-card-section class="q-pa-sm"><div class="text-overline text-primary">Actions</div><q-list dense><q-item v-for="f in e.featList.filter((x) => x.act)" :key="f.slot.id"><q-item-section>{{ f.name }}</q-item-section><q-item-section side><q-chip dense outline>{{ f.act === 'R' ? 'Reaction' : '1 action' }}</q-chip></q-item-section></q-item></q-list><div class="text-caption text-grey-5 q-mt-xs">{{ e.basic.join(' · ') }}</div></q-card-section></q-card>
        </div>
        <div class="col-12 col-md-4 column q-gutter-sm">
          <q-card flat bordered><q-card-section class="q-pa-sm"><div class="text-overline text-primary">Feats</div><q-list dense><q-item v-for="f in e.featList" :key="f.slot.id" clickable @click="state.picking = f.slot.id"><q-item-section>{{ f.name || '— not selected —' }}</q-item-section><q-item-section v-if="!['ok', 'todo'].includes(slotStatus(f.slot))" side><q-icon name="warning" color="warning" /></q-item-section><q-item-section side class="text-caption">L{{ f.level }}</q-item-section></q-item></q-list></q-card-section></q-card>
          <q-card flat bordered><q-card-section class="q-pa-sm"><div class="text-overline text-primary">Gear</div><q-list dense><q-item v-for="g in e.gear" :key="g[0]"><q-item-section>{{ g[0] }}</q-item-section><q-item-section side>x{{ g[1] }}</q-item-section></q-item></q-list></q-card-section></q-card>
          <q-card flat bordered style="height:300px"><q-card-section class="q-pa-sm fit"><RefTabs :tabs="['Details']" /></q-card-section></q-card>
        </div>
      </q-page>
    </q-page-container>
  </q-layout>
</template>
