<script setup>
// Variant C, "Sections": a vitals strip lives in the header, always on screen; a left q-drawer nav switches the main area between
// Overview, Skills, Feats, Spells, Gear, Plan and Details. Planning is its own section (all levels as columns), not a permanent panel.
import { ref } from 'vue'
import TopBar from './TopBar.vue'
import SheetBits from './SheetBits.vue'
import RefTabs from './RefTabs.vue'
import PlanList from './PlanList.vue'
import { state, todos, issues, engine, fmt, setLevel } from './store.js'
const sec = ref('Overview')
const NAV = [['Overview', 'dashboard'], ['Skills', 'psychology'], ['Feats', 'military_tech'], ['Spells', 'auto_fix_high'], ['Gear', 'backpack'], ['Plan', 'checklist'], ['Details', 'info']]
const e = engine
</script>
<template>
  <q-layout container view="hHh lpR fFf" class="absolute-full">
    <TopBar>
      <div class="row items-center q-px-md q-pb-sm q-gutter-lg">
        <SheetBits part="vitals" style="max-width:600px" />
        <q-btn-group flat><q-btn dense flat icon="remove" @click="setLevel(state.level - 1)" /><q-btn dense flat no-caps :label="'Level ' + state.level" /><q-btn dense flat icon="add" @click="setLevel(state.level + 1)" /></q-btn-group>
        <div class="row no-wrap"><q-btn v-for="(s, a) in e.scores" :key="a" flat dense no-caps stack @click="state.picking = state.level >= 5 ? 'b5' : 'b1'"><div class="text-caption text-grey-6">{{ a.toUpperCase() }}</div><div class="text-subtitle1 text-weight-bold">{{ fmt(e.mods[a]) }}</div></q-btn></div>
      </div>
    </TopBar>
    <q-drawer :model-value="true" side="left" bordered :width="170" :breakpoint="0">
      <q-list><q-item v-for="[n, ic] in NAV" :key="n" clickable v-ripple :active="sec === n" active-class="text-primary bg-grey-9" @click="sec = n"><q-item-section avatar><q-icon :name="ic" /></q-item-section><q-item-section>{{ n }}</q-item-section><q-item-section v-if="n === 'Plan' && todos.length + issues.length" side><q-badge color="warning" text-color="black">{{ todos.length + issues.length }}</q-badge></q-item-section></q-item></q-list>
    </q-drawer>
    <q-page-container>
      <q-page class="q-pa-md">
        <div v-if="sec === 'Overview'" class="row q-col-gutter-md"><div class="col-12 col-md-6"><q-card flat bordered><q-card-section class="q-pa-sm"><div class="text-overline text-primary">Skills</div><SheetBits part="skills" /></q-card-section></q-card></div><div class="col-12 col-md-6" style="height:560px"><RefTabs :tabs="['Weapons', 'Defense', 'Actions']" /></div></div>
        <q-card v-else-if="sec === 'Skills'" flat bordered style="max-width:560px"><q-card-section class="q-pa-sm"><div class="text-overline text-primary">Skills</div><SheetBits part="skills" /></q-card-section></q-card>
        <RefTabs v-else-if="sec === 'Feats'" :tabs="['Feats']" />
        <RefTabs v-else-if="sec === 'Spells'" :tabs="['Spells']" />
        <RefTabs v-else-if="sec === 'Gear'" :tabs="['Gear']" />
        <RefTabs v-else-if="sec === 'Details'" :tabs="['Details']" />
        <div v-else class="row q-col-gutter-sm"><div v-for="lv in 5" :key="lv" class="col"><q-card flat bordered><PlanList :level-only="lv" /></q-card></div></div>
      </q-page>
    </q-page-container>
  </q-layout>
</template>
