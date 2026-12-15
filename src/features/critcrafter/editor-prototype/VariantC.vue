<script setup>
// Variant C, "Sections": a vitals strip is always on screen; a left nav switches the main area between Overview, Skills,
// Feats, Spells, Gear, Details and Plan. Planning is its own section (all levels as columns), not a permanent panel.
import { ref } from 'vue'
import TopBar from './TopBar.vue'
import SheetBits from './SheetBits.vue'
import RefTabs from './RefTabs.vue'
import PlanList from './PlanList.vue'
import { state, todos, issues, engine, fmt, setLevel } from './store.js'
const sec = ref('Overview')
const NAV = ['Overview', 'Skills', 'Feats', 'Spells', 'Gear', 'Plan', 'Details']
const e = engine
</script>
<template>
  <div style="display:contents">
    <TopBar />
    <div class="row" style="padding:8px 14px;border-bottom:1px solid var(--line);flex:none;gap:20px"><SheetBits part="vitals" style="max-width:560px" /><div class="row"><button class="ghost" @click="setLevel(state.level - 1)">−</button><div class="abil" style="cursor:default"><small>LEVEL</small><b>{{ state.level }}</b></div><button class="ghost" @click="setLevel(state.level + 1)">+</button></div>
      <div class="row" style="gap:4px"><div class="abil" v-for="(s, a) in e.scores" :key="a" @click="state.picking = state.level >= 5 ? 'b5' : 'b1'"><small>{{ a.toUpperCase() }}</small><b>{{ fmt(e.mods[a]) }}</b></div></div></div>
    <div class="main">
      <div class="sbnav" style="width:150px;padding:8px;border-right:1px solid var(--line);flex:none"><button v-for="n in NAV" :key="n" :class="{ on: sec === n }" @click="sec = n">{{ n }}<span v-if="n === 'Plan' && todos.length + issues.length" class="badge">{{ todos.length + issues.length }}</span></button></div>
      <div class="scroll grow" style="padding:12px;min-width:0">
        <div v-if="sec === 'Overview'" style="display:grid;grid-template-columns:1fr 1fr;gap:12px"><div class="panel"><h3>Skills</h3><SheetBits part="skills" /></div><RefTabs :tabs="['Weapons', 'Defense', 'Actions']" /></div>
        <div v-else-if="sec === 'Skills'" class="panel" style="max-width:520px"><h3>Skills</h3><SheetBits part="skills" /></div>
        <RefTabs v-else-if="sec === 'Feats'" :tabs="['Feats']" />
        <RefTabs v-else-if="sec === 'Spells'" :tabs="['Spells']" />
        <RefTabs v-else-if="sec === 'Gear'" :tabs="['Gear']" />
        <RefTabs v-else-if="sec === 'Details'" :tabs="['Details']" />
        <div v-else style="display:grid;grid-template-columns:repeat(5,1fr);gap:10px"><div v-for="lv in 5" :key="lv" class="panel"><PlanList :level-only="lv" /></div></div>
      </div>
    </div>
  </div>
</template>
