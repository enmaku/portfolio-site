<script setup>
// The always-visible reference sheet pieces. `part` picks one: header | vitals | skills. All Quasar components.
import { state, engine, fmt, inspect, editMod, setLevel, RANK_LETTER, slotText } from './store.js'
defineProps({ part: { type: String, required: true } })
const e = engine
const hpCur = () => (state.hpCur == null ? e.value.byKey.hp.value : Math.min(state.hpCur, e.value.byKey.hp.value))
const slot = (id) => state.slots.find((s) => s.id === id)
const open = (id) => { state.picking = id }
</script>
<template>
  <div v-if="part === 'header'">
    <div class="row items-center no-wrap q-gutter-sm">
      <div class="col"><div class="text-caption text-grey-6">Character name</div><div class="text-h6">Ysolde Vane</div></div>
      <q-btn-group flat><q-btn dense flat icon="remove" @click="setLevel(state.level - 1)" /><q-btn dense flat no-caps :label="'Level ' + state.level" /><q-btn dense flat icon="add" @click="setLevel(state.level + 1)" /></q-btn-group>
      <q-chip dense outline label="XP 0" />
    </div>
    <div class="row q-gutter-xs q-my-xs"><q-btn v-for="[id, fb] in [['anc', 'Ancestry'], ['her', 'Heritage'], ['bg', 'Background'], ['cls', 'Class']]" :key="id" dense flat no-caps color="primary" :label="slotText(slot(id)) || fb" @click="open(id)" /></div>
    <div class="row no-wrap items-center q-gutter-xs">
      <q-btn v-for="(s, a) in e.scores" :key="a" flat dense no-caps stack class="col" @click="open(slot('b5')?.level <= state.level ? 'b5' : 'b1')"><div class="text-caption text-grey-6">{{ a.toUpperCase() }}</div><div class="text-subtitle1 text-weight-bold">{{ fmt(e.mods[a]) }}</div><q-tooltip>Score {{ s }} · click to edit boosts</q-tooltip></q-btn>
      <q-separator vertical inset /><div class="col text-center"><div class="text-caption text-grey-6">SPEED</div><div class="text-subtitle1">25 ft</div></div><div class="col text-center"><div class="text-caption text-grey-6">SIZE</div><div class="text-subtitle1">Med</div></div>
    </div>
  </div>
  <div v-else-if="part === 'vitals'" class="ep-vitals">
    <div class="ep-hero cc-card"><div><div class="bg-primary text-white text-center cursor-pointer q-pa-md" style="border-radius:12px;min-width:96px" @click="inspect('ac')"><div class="cc-label text-white">Armor class <q-btn flat round dense size="xs" icon="edit" color="white" @click.stop="editMod('ac')" /></div><div style="font-size:40px;line-height:1;font-weight:600">{{ e.byKey.ac.value }}</div></div></div>
    <div style="flex:1;min-width:150px">
      <div class="text-caption text-grey-5 cursor-pointer" @click="inspect('hp')">HP {{ hpCur() }} / {{ e.byKey.hp.value }} <q-btn flat round dense size="xs" icon="edit" color="grey-6" @click.stop="editMod('hp')" /></div><q-linear-progress :value="hpCur() / e.byKey.hp.value" size="12px" rounded color="blue-8" track-color="blue-grey-10" class="cursor-pointer" @click="inspect('hp')" />
      <q-btn-group flat class="q-mt-xs"><q-btn dense outline label="−1" @click="state.hpCur = Math.max(0, hpCur() - 1)" /><q-btn dense outline label="+1" @click="state.hpCur = Math.min(e.byKey.hp.value, hpCur() + 1)" /><q-btn dense outline no-caps label="Rest" @click="state.hpCur = e.byKey.hp.value" /></q-btn-group>
    </div></div>
    <q-list dense class="cc-card q-pa-xs">
      <q-item v-for="k in ['fort', 'ref', 'will']" :key="k" clickable dense @click="inspect(k)"><q-item-section avatar><q-avatar size="20px" :color="e.byKey[k].rank > 2 ? 'primary' : 'deep-orange-9'" text-color="white" font-size="11px">{{ RANK_LETTER[e.byKey[k].rank] }}</q-avatar></q-item-section><q-item-section side class="ep-num" :class="e.byKey[k].lines.some((l) => l.override) ? 'text-info' : ''">{{ fmt(e.byKey[k].value) }}</q-item-section><q-item-section>{{ e.byKey[k].label }}</q-item-section><q-item-section side><q-btn flat round dense size="xs" icon="edit" color="grey-6" @click.stop="editMod(k)"><q-tooltip>Edit modifier</q-tooltip></q-btn></q-item-section></q-item>
    </q-list>
    <q-list dense class="cc-card q-pa-xs">
      <q-item v-for="k in ['perc', 'init', 'spelldc', 'spellatk']" :key="k" clickable dense @click="inspect(k)"><q-item-section side class="ep-num">{{ k === 'spelldc' ? e.byKey[k].value : fmt(e.byKey[k].value) }}</q-item-section><q-item-section>{{ e.byKey[k].label }}</q-item-section><q-item-section side><q-btn flat round dense size="xs" icon="edit" color="grey-6" @click.stop="editMod(k)"><q-tooltip>Edit modifier</q-tooltip></q-btn></q-item-section></q-item>
    </q-list>
  </div>
  <q-list v-else dense class="cc-list">
    <q-item v-for="sk in e.skills" :key="sk.key" clickable dense @click="inspect(sk.key)">
      <q-item-section avatar><q-avatar size="20px" :color="sk.rank ? 'deep-orange-9' : 'grey-8'" text-color="white" font-size="11px">{{ RANK_LETTER[sk.rank] }}</q-avatar></q-item-section>
      <q-item-section side class="ep-num" :class="sk.lines.some((l) => l.override) ? 'text-info' : ''">{{ fmt(sk.value) }}</q-item-section>
      <q-item-section>{{ sk.label }}</q-item-section><q-item-section side class="text-caption">{{ sk.abil }}</q-item-section><q-item-section side><q-btn flat round dense size="xs" icon="edit" color="grey-6" @click.stop="editMod(sk.key)"><q-tooltip>Edit modifier</q-tooltip></q-btn></q-item-section>
    </q-item>
  </q-list>
</template>
