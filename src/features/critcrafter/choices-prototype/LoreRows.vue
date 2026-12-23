<script setup>
// PROTOTYPE (#669). Lore skills on the sheet's Skills card, under the sixteen skills. Take C adds them here ("+ Lore" asks
// where the training comes from); A and B add them in the plan, so here they are read-only.
import { computed, ref } from 'vue'
import { state, engine, fmt } from '../editor-prototype/store.js'
import { skillsAt } from '../levelup-prototype/build.js'
import RankDot from '../levelup-prototype/RankDot.vue'
import { cx, COMMON_LORES, addLore, removeLore } from './choices.js'
const have = computed(() => skillsAt(state.level))
const rows = computed(() => have.value.lores().map((name) => { const r = have.value.rank(name); return { name, r, v: engine.value.mods.Int + (r ? state.level : 0) + r, from: have.value.from(name), mine: state.ch?.lores.some((l) => l.name === name) } }))
const name = ref(null); const from = ref(null); const opts = ref(COMMON_LORES)
// Where a Lore can come from in take C: a free trained-skill pick, an Intelligence skill, or one of the feats that grant one.
const SOURCES = computed(() => ['Trained skills (L1)', ...state.slots.filter((s) => s.kind === 'skills' && s.cat === 'int' && s.level <= state.level).map((s) => `${s.label} (L${s.level})`), 'Skill Training feat', 'Additional Lore feat', 'Other (GM grant)'])
function filter(val, update) { update(() => { const n = val.toLowerCase(); opts.value = COMMON_LORES.filter((x) => x.toLowerCase().includes(n)) }) }
function newVal(val, done) { const v = val.trim(); if (v) done(/ lore$/i.test(v) ? v : `${v} Lore`, 'add-unique') }
function add() { if (!name.value) return; addLore(name.value, from.value || 'Other (GM grant)'); name.value = null; from.value = null; cx.loreAdd = false }
</script>
<template>
  <q-list dense class="cc-list">
    <q-item v-for="l in rows" :key="l.name" dense>
      <q-item-section avatar><RankDot :rank="l.r" /></q-item-section>
      <q-item-section side class="ep-num">{{ fmt(l.v) }}</q-item-section>
      <q-item-section><q-item-label>{{ l.name }}</q-item-label><q-item-label caption>from {{ l.from }}</q-item-label></q-item-section>
      <q-item-section side class="text-caption">Int</q-item-section>
      <q-item-section v-if="cx.variant === 'C' && l.mine" side><q-btn flat round dense size="sm" icon="delete" color="negative" @click="removeLore(l.name)"><q-tooltip>Delete</q-tooltip></q-btn></q-item-section>
    </q-item>
    <q-item v-if="cx.variant === 'C' && !cx.loreAdd" dense clickable class="text-primary" @click="cx.loreAdd = true"><q-item-section avatar><q-icon name="add" /></q-item-section><q-item-section>Lore</q-item-section></q-item>
    <div v-if="cx.variant === 'C' && cx.loreAdd" class="q-pa-sm column q-gutter-sm">
      <q-select v-model="name" dense outlined use-input fill-input hide-selected input-debounce="0" new-value-mode="add-unique" :options="opts" label="Lore" autofocus @filter="filter" @new-value="newVal" />
      <q-select v-model="from" dense outlined :options="SOURCES" label="Where the training comes from" />
      <div class="row q-gutter-sm justify-end"><q-btn flat no-caps label="Cancel" @click="cx.loreAdd = false" /><q-btn unelevated no-caps color="primary" label="Add" :disable="!name" @click="add" /></div>
    </div>
  </q-list>
</template>
