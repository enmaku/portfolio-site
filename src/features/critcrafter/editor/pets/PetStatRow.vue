<script setup>
// #663: A pet's numbers in one row: HP (tap for the keypad; a pet that shares the character's HP opens the character's), AC,
// saves, Perception, its main Strike, DC or skill. Every number opens its Breakdown.
import CondNum from '../conditions/CondNum.vue'
import { state, fmt, inspect } from '../store/index.js'
import { hpOf } from '../conditions/condActions.js'
defineProps({ p: { type: Object, required: true }, compact: Boolean })
const STATS = [['ac', 'AC', true], ['fort', 'Fort'], ['ref', 'Ref'], ['will', 'Will'], ['perc', 'Perc'], ['atk', null]]
// `hpVia`: damage to a swarm or horde goes to the character after its own weakness and resistance.
function openHp(p) { state.hpWho = p.sharedHp ? 'self' : p.id; state.hpVia = p.damageRules ? p.id : null; state.hpDialog = true }
</script>
<template>
  <div v-if="p.st" class="row no-wrap items-center" :class="compact ? 'q-gutter-x-xs' : 'q-gutter-x-sm'">
    <button type="button" data-play class="ep-plain text-center" :style="compact ? 'min-width:64px' : 'min-width:84px'" @click="openHp(p)">
      <div class="text-caption text-grey-6">{{ p.sharedHp ? 'HP (shared)' : 'HP' }}</div>
      <div :class="compact ? 'text-subtitle2' : 'text-subtitle1 text-weight-bold'"><span :class="{ 'text-red-3': hpOf(p.sharedHp ? 'self' : p.id).cur === 0 }">{{ hpOf(p.sharedHp ? 'self' : p.id).cur }}</span><span class="text-grey-5">/<CondNum :row="p.hp">{{ p.hp.value }}</CondNum></span></div>
      <q-tooltip>{{ p.sharedHp ? 'Damage to it comes off your Hit Points: tap for the keypad' : 'Tap to change HP' }}</q-tooltip>
    </button>
    <q-separator vertical inset />
    <q-btn v-for="[k, l, flat] in STATS.filter(([k]) => p.st[k])" :key="k" flat dense no-caps stack class="col" style="min-width:0" @click="inspect(p.st[k].key)">
      <div class="text-caption text-grey-6 ellipsis" style="width:0;min-width:100%">{{ l || p.attack }}</div>
      <div :class="compact ? 'text-subtitle2' : 'text-subtitle1 text-weight-bold'"><CondNum :row="p.st[k]">{{ flat || (k === 'atk' && p.headDc) ? p.st[k].value : fmt(p.st[k].value) }}</CondNum></div>
    </q-btn>
  </div>
</template>
