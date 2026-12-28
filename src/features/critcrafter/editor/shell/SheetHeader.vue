<script setup>
// The top of the sheet: name, level, ancestry to class, attributes, speed (and travel speed) and size.
import { computed } from 'vue'
import { ro } from '../viewerLink/view.js' // #709
import CondNum from '../conditions/CondNum.vue'
import { state, engine as e, fmt, totalText, inspect, setLevel, slotText, slotById } from '../store/index.js'
import HeaderName from '../plan/HeaderName.vue'
// The latest boosts up to the current level.
const boostSlot = () => state.slots.filter((s) => s.kind === 'boost' && s.level <= state.level).at(-1).id
const open = (id) => { state.picking = id }
// A visitor isn't shown what wasn't chosen (#754).
const HEADER = [['ancestry', 'Ancestry'], ['heritage', 'Heritage'], ['background', 'Background'], ['class', 'Class']]
const header = computed(() => HEADER.filter(([id]) => !ro.value || slotText(slotById(id))))
</script>
<template>
  <div>
    <div class="row items-center no-wrap q-gutter-sm">
      <div class="col"><HeaderName /></div>
      <q-btn-group flat><q-btn data-edit dense flat icon="remove" aria-label="Level down" @click="setLevel(state.level - 1)" /><div class="row flex-center text-weight-medium" style="padding:0 .285em;font-size:14px" aria-live="polite">Level {{ state.level }}</div><q-btn data-edit dense flat icon="add" aria-label="Level up" @click="setLevel(state.level + 1)" /></q-btn-group>
      <q-chip dense outline label="XP 0" />
    </div>
    <div class="row q-gutter-xs q-my-xs"><q-btn v-for="[id, fb] in header" :key="id" dense flat no-caps color="primary" :label="slotText(slotById(id)) || fb" @click="open(id)" /></div>
    <div class="row no-wrap items-center q-gutter-xs">
      <q-btn v-for="(m, a) in e.mods" :key="a" flat dense no-caps stack class="col" :aria-label="`${a.toUpperCase()} ${fmt(m)}: boosts`" @click="open(boostSlot())"><div class="text-caption text-grey-6">{{ a.toUpperCase() }}</div><div class="text-subtitle1 text-weight-bold">{{ fmt(m) }}</div><q-tooltip>Click for boosts</q-tooltip></q-btn>
      <q-separator vertical inset /><div class="col text-center"><button type="button" class="ep-plain full-width" @click="inspect('speed')"><div class="text-caption text-grey-6">SPEED</div><div class="text-subtitle1"><CondNum :row="e.byKey.speed">{{ e.byKey.speed.value }} ft</CondNum></div></button><button type="button" class="ep-plain full-width text-caption text-grey-5 text-no-wrap q-py-xs" @click="inspect('speed:travel')">Travel <CondNum :row="e.byKey['speed:travel']">{{ totalText(e.byKey['speed:travel']) }}</CondNum></button></div><div class="col text-center"><div class="text-caption text-grey-6">SIZE</div><div class="text-subtitle1">{{ e.size || '–' }}</div></div>
    </div>
  </div>
</template>
