<script setup>
// The always-visible reference sheet pieces. `part` picks one: header | vitals | skills.
import { state, engine, fmt, inspect, setLevel, RANK_LETTER, slotText } from './store.js'
defineProps({ part: { type: String, required: true } })
const e = engine
const hpCur = () => (state.hpCur == null ? e.value.byKey.hp.value : Math.min(state.hpCur, e.value.byKey.hp.value))
const slot = (id) => state.slots.find((s) => s.id === id)
const open = (id) => { state.picking = id }
</script>
<template>
  <div v-if="part === 'header'">
    <div class="row wrap" style="gap:14px;align-items:flex-end">
      <div><div class="dim" style="font-size:11px">Character name</div><h1>Ysolde Vane</h1></div>
      <div class="row"><button class="ghost" @click="setLevel(state.level - 1)">−</button><div class="abil" style="cursor:default"><small>Level</small><b>{{ state.level }}</b></div><button class="ghost" @click="setLevel(state.level + 1)">+</button></div>
      <div class="abil" style="cursor:default"><small>XP</small><b>0</b></div>
      <div class="row wrap" style="gap:4px"><button class="ghost" @click="open('anc')">{{ slotText(slot('anc')) || 'Ancestry' }}</button><button class="ghost" @click="open('her')">{{ slotText(slot('her')) || 'Heritage' }}</button><button class="ghost" @click="open('bg')">{{ slotText(slot('bg')) || 'Background' }}</button><button class="ghost" @click="open('cls')">{{ slotText(slot('cls')) || 'Class' }}</button></div>
    </div>
    <div class="row wrap" style="gap:6px;margin-top:8px;align-items:flex-end">
      <div class="abil" v-for="(s, a) in e.scores" :key="a" @click="open(slot('b5')?.level <= state.level ? 'b5' : 'b1')"><small>{{ a.toUpperCase() }}</small><b>{{ fmt(e.mods[a]) }}</b></div>
      <div class="abil" style="margin-left:14px;cursor:default"><small>SPEED</small><b>25 ft</b></div><div class="abil" style="cursor:default"><small>SIZE</small><b>Med</b></div>
    </div>
  </div>
  <div v-else-if="part === 'vitals'" class="row" style="align-items:flex-start;gap:14px">
    <div class="shield" @click="inspect('ac')"><small>AC</small><b>{{ e.byKey.ac.value }}</b></div>
    <div class="grow" style="min-width:150px">
      <div class="bar" style="cursor:pointer" @click="inspect('hp')"><i :style="{ width: (hpCur() / e.byKey.hp.value * 100) + '%' }"></i><span>HP {{ hpCur() }}/{{ e.byKey.hp.value }}</span></div>
      <div class="row" style="margin-top:4px"><button @click="state.hpCur = Math.max(0, hpCur() - 1)">−1</button><button @click="state.hpCur = Math.min(e.byKey.hp.value, hpCur() + 1)">+1</button><button @click="state.hpCur = e.byKey.hp.value">Rest</button></div>
    </div>
    <div>
      <div v-for="k in ['fort', 'ref', 'will']" :key="k" class="srow" :class="{ ov: e.byKey[k].lines.some((l) => l.override) }" @click="inspect(k)"><span class="rank" :class="RANK_LETTER[e.byKey[k].rank]">{{ RANK_LETTER[e.byKey[k].rank] }}</span><span class="v">{{ fmt(e.byKey[k].value) }}</span>{{ e.byKey[k].label }}</div>
    </div>
    <div>
      <div v-for="k in ['perc', 'init', 'spelldc', 'spellatk']" :key="k" class="srow" @click="inspect(k)"><span class="v" style="width:36px">{{ k === 'spelldc' ? e.byKey[k].value : fmt(e.byKey[k].value) }}</span>{{ e.byKey[k].label }}</div>
    </div>
  </div>
  <div v-else>
    <div v-for="sk in e.skills" :key="sk.key" class="srow" :class="{ ov: sk.lines.some((l) => l.override) }" @click="inspect(sk.key)">
      <span class="rank" :class="RANK_LETTER[sk.rank]">{{ RANK_LETTER[sk.rank] }}</span><span class="v">{{ fmt(sk.value) }}</span><span class="grow">{{ sk.label }}</span><span class="dim" style="font-size:11px">{{ sk.abil }}</span>
    </div>
  </div>
</template>
