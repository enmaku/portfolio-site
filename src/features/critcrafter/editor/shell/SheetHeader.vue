<script setup>
// The top of the sheet: name, level, ancestry to class, attributes, speed and size.
import CondNum from '../conditions/CondNum.vue'
import { state, engine as e, fmt, inspect, setLevel, slotText } from '../store/index.js'
import HeaderName from '../plan/HeaderName.vue'
const slot = (id) => state.slots.find((s) => s.id === id)
const open = (id) => { state.picking = id }
</script>
<template>
  <div>
    <div class="row items-center no-wrap q-gutter-sm">
      <div class="col"><HeaderName /></div>
      <q-btn-group flat><q-btn data-edit dense flat icon="remove" @click="setLevel(state.level - 1)" /><q-btn dense flat no-caps :label="'Level ' + state.level" /><q-btn data-edit dense flat icon="add" @click="setLevel(state.level + 1)" /></q-btn-group>
      <q-chip dense outline label="XP 0" />
    </div>
    <div class="row q-gutter-xs q-my-xs"><q-btn v-for="[id, fb] in [['anc', 'Ancestry'], ['her', 'Heritage'], ['bg', 'Background'], ['cls', 'Class']]" :key="id" dense flat no-caps color="primary" :label="slotText(slot(id)) || fb" @click="open(id)" /></div>
    <div class="row no-wrap items-center q-gutter-xs">
      <q-btn v-for="(s, a) in e.scores" :key="a" flat dense no-caps stack class="col" @click="open(slot('b5')?.level <= state.level ? 'b5' : 'b1')"><div class="text-caption text-grey-6">{{ a.toUpperCase() }}</div><div class="text-subtitle1 text-weight-bold">{{ fmt(e.mods[a]) }}</div><q-tooltip>Score {{ s }} · click for boosts</q-tooltip></q-btn>
      <q-separator vertical inset /><div class="col text-center cursor-pointer" @click="inspect('speed')"><div class="text-caption text-grey-6">SPEED</div><div class="text-subtitle1"><CondNum :row="e.byKey.speed">{{ e.byKey.speed.value }} ft</CondNum></div></div><div class="col text-center"><div class="text-caption text-grey-6">SIZE</div><div class="text-subtitle1">Med</div></div>
    </div>
  </div>
</template>
